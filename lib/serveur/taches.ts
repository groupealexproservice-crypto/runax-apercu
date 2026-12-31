/**
 * Tâches planifiées du serveur : envoi de la file des courriels, purge des données arrivées au terme de leur
 * conservation, messages des connecteurs à reprendre, clôture des semaines des challenges collectifs, rappels des sorties
 * de club, rappels et alertes du poste de pilotage. Elles tournent dans le processus Node de l'application (instrumentation.ts), à intervalle régulier,
 * sans service externe. Plusieurs instances peuvent tourner ensemble : la file verrouille chaque message
 * (FOR UPDATE SKIP LOCKED) et les purges sont sans effet quand il n'y a rien à retirer.
 *
 * RUNAX_TACHES_INTERVALLE_S : secondes entre deux tours (défaut 60) ; 0 arrête les tâches (par exemple sur une
 * instance réservée aux pages, si une autre instance s'en charge).
 */
import { VALIDITE_BROUILLON_JOURS } from '@/lib/domain/avis-incident';
import { CONSERVATION, limiteConservation } from '@/lib/domain/conservation';
import { dateDuJour } from '@/lib/domain/validation';
import { avertirDesChallenges } from './avis-challenges';
import { cloreSemainesEchues } from './contributions';
import { stockageDe, type OptionsStockage } from './depots';
import { natureDe } from './erreurs';
import { traiterFileCourriels, type OptionsFile } from './file-courriels';
import { FENETRE_MAX_MS } from './limitation';
import { actualiserPilotage } from './pilotage';
import { traiterReceptionsDues } from './receptions';
import { rappelerSorties } from './sorties-club';

export const INTERVALLE_PAR_DEFAUT_S = 60;
const INTERVALLE_MAX_S = 3600;

/** Intervalle en millisecondes, ou null si les tâches sont arrêtées. Une valeur invalide garde le défaut. */
export function intervalleTaches(env: Record<string, string | undefined> = process.env): number | null {
  const brut = env.RUNAX_TACHES_INTERVALLE_S?.trim();
  if (brut === undefined || brut === '') return INTERVALLE_PAR_DEFAUT_S * 1000;
  if (!/^\d+$/.test(brut)) return INTERVALLE_PAR_DEFAUT_S * 1000;
  const secondes = Number(brut);
  if (secondes === 0) return null;
  return Math.min(secondes, INTERVALLE_MAX_S) * 1000;
}

export interface BilanPurge {
  sessions: 'faite';
  jetons: number;
  adressesEnAttente: number;
  courriels: number;
  signalements: number;
  decisions: number;
  presentationsRetirees: number;
  journal: number;
  avisIncidents: number;
  tentatives: number;
  syntheses: number;
  rappels: number;
  alertes: number;
  paiements: number;
  receptions: number;
  avis: number;
  reponsesClub: number;
  invitations: number;
  demandesPartenariat: number;
  tiragesSimules: number;
}

/**
 * Retire ce qui est arrivé au terme de sa conservation (lib/domain/conservation.ts) : sessions et liens expirés,
 * nouvelles adresses jamais confirmées, messages traités, signalements fermés, décisions levées, présentations retirées
 * d'un profil dont la décision n'a pas été contestée dans le délai, entrées anciennes du journal de l'équipe, avis
 * d'incident (versions jamais envoyées après 7 jours, avis envoyés après 60 jours, avec leurs messages), tentatives
 * comptées par la limitation après une heure (lib/serveur/limitation.ts, FENETRE_MAX_MS), synthèses et rappels du poste de
 * pilotage après 90 jours, alertes après un an, événements de paiement après 90 jours, messages des connecteurs après
 * 30 jours, traités ou non, avis des clubs après 90 jours, réponses à une sortie de club 90 jours après elle,
 * invitations à leur échéance, demandes de partenariat après 12 mois, essais de tirage après 30 jours.
 */
export async function purgerDonneesExpirees(options?: OptionsStockage): Promise<BilanPurge> {
  const maintenant = options?.maintenant ?? new Date();
  const limite = (jours: number) => limiteConservation(jours, maintenant);
  return stockageDe(options).transaction(async (d) => {
    await d.sessions.supprimerExpirees(maintenant);
    const jetons = await d.jetons.purgerExpires(maintenant);
    const adressesEnAttente = await d.usagers.purgerCourrielsEnAttente(limite(CONSERVATION.adresseEnAttente.jours));
    const courriels = await d.courriels.purgerTraites(limite(CONSERVATION.courriels.jours));
    const signalements = await d.signalements.purgerFermesAvant(limite(CONSERVATION.signalements.jours));
    const decisions = await d.decisions.purgerLeveesAvant(limite(CONSERVATION.decisionsLevees.jours));
    const presentationsRetirees = await d.decisions.effacerPresentationsNonContesteesAvant(
      limite(CONSERVATION.profilRetire.jours),
    );
    const journal = await d.audit.purgerAvant(limite(CONSERVATION.journal.jours));
    const avisIncidents = await d.avisIncidents.purger(
      limite(VALIDITE_BROUILLON_JOURS),
      limite(CONSERVATION.avisIncidents.jours),
    );
    const tentatives = await d.limitation.purgerAvant(new Date(maintenant.getTime() - FENETRE_MAX_MS));
    // Poste de pilotage et paiements (migration 0019) : le reste part avec le compte.
    const syntheses = await d.synthesesHebdo.purgerAvant(limite(CONSERVATION.syntheses.jours));
    const rappels = await d.rappelsEnvoyes.purgerAvant(limite(CONSERVATION.rappels.jours));
    const alertes = await d.alertesSuivi.purgerAvant(limite(CONSERVATION.alertes.jours));
    const paiements = await d.evenementsPaiement.purgerAvant(limite(CONSERVATION.paiements.jours));
    // Une borne comprise : une milliseconde avant la limite, comme les autres purges.
    const avant = (jours: number) => ({ max: new Date(limite(jours).getTime() - 1).toISOString() });
    const receptions = await d.receptions.supprimer({ recueLe: avant(CONSERVATION.receptions.jours) });
    const avis = await d.avis.supprimer({ creeLe: avant(CONSERVATION.avis.jours) });
    const reponsesClub = await d.social.purgerReponsesAvant(dateDuJour(limite(CONSERVATION.reponsesClub.jours)));
    const invitations = await d.clubInvitations.supprimer({ expireLe: { max: maintenant.toISOString() } });
    const demandesPartenariat = await d.demandesPartenariat.supprimer({
      recueLe: avant(CONSERVATION.demandesPartenariat.jours),
    });
    // Un tirage réel ne s'efface pas ici : sa durée se fixe avant d'ouvrir le premier concours (docs/a-confirmer.md).
    const tiragesSimules = await d.tirages.supprimer({
      nature: 'simulation',
      faitLe: avant(CONSERVATION.tiragesSimules.jours),
    });
    return {
      sessions: 'faite',
      jetons,
      adressesEnAttente,
      courriels,
      signalements,
      decisions,
      presentationsRetirees,
      journal,
      avisIncidents,
      tentatives,
      syntheses,
      rappels,
      alertes,
      paiements,
      receptions,
      avis,
      reponsesClub,
      invitations,
      demandesPartenariat,
      tiragesSimules,
    };
  });
}

export interface OptionsTaches extends OptionsFile {
  journal?: Pick<Console, 'info' | 'warn' | 'error'>;
}

/** Un tour complet. Chaque tâche est indépendante : l'échec de l'une n'empêche pas les suivantes. */
export async function tourDeTaches(options: OptionsTaches = {}): Promise<void> {
  const journal = options.journal ?? console;
  const commun = { stockage: options.stockage, maintenant: options.horloge?.() };
  const taches: readonly [nom: string, action: () => Promise<unknown>][] = [
    ['file des courriels', () => traiterFileCourriels(options)],
    ['purge', () => purgerDonneesExpirees(commun)],
    // Avant la clôture des semaines : une correction en attente compte encore.
    ['connecteurs', () => traiterReceptionsDues({ ...commun, journal })],
    ['challenges collectifs', () => cloreSemainesEchues(commun)],
    // Après la réception des sorties : une semaine tout juste validée n'a plus à être rappelée.
    ['avis des challenges', () => avertirDesChallenges(commun)],
    ['rappels des clubs', () => rappelerSorties(commun)],
    ['poste de pilotage', () => actualiserPilotage(commun)],
  ];
  for (const [nom, action] of taches) {
    try {
      await action();
    } catch (erreur) {
      journal.error(`[tâches] ${nom} : échec (${natureDe(erreur)}) ; nouvel essai au prochain tour.`);
    }
  }
}

/** Arrête les tours, puis attend la fin du tour déjà commencé. */
export type ArreterTaches = () => Promise<void>;

/**
 * Un seul planificateur par processus, même si Next.js compile ce module en plusieurs exemplaires
 * (même principe que la file d'écriture du stockage fichier).
 */
const CLE_PLANIFICATEUR = Symbol.for('runax.taches.planificateur');

interface PlanificateurProcessus {
  arreter: ArreterTaches;
}

function planificateurDuProcessus(): PlanificateurProcessus | undefined {
  const porteur = globalThis as unknown as Record<symbol, PlanificateurProcessus | undefined>;
  return porteur[CLE_PLANIFICATEUR];
}

function rangerPlanificateur(planificateur: PlanificateurProcessus | undefined): void {
  const porteur = globalThis as unknown as Record<symbol, PlanificateurProcessus | undefined>;
  porteur[CLE_PLANIFICATEUR] = planificateur;
}

/** Réservé aux tests : oublie le planificateur du processus. */
export function reinitialiserTachesPourTests(): void {
  rangerPlanificateur(undefined);
}

/**
 * Démarre les tours à intervalle régulier. Renvoie la fonction qui les arrête et attend le tour en cours.
 * Un tour ne chevauche jamais le suivant. Un second appel dans le même processus ne démarre pas un autre planificateur.
 */
export function demarrerTaches(intervalleMs: number, options: OptionsTaches = {}): ArreterTaches {
  const existant = planificateurDuProcessus();
  if (existant) return existant.arreter;

  let arrete = false;
  let enCours: Promise<void> | null = null;
  let arretEnCours: Promise<void> | null = null;

  const tour = () => {
    if (arrete || enCours) return;
    enCours = (async () => {
      try {
        await tourDeTaches(options);
      } finally {
        enCours = null;
      }
    })();
  };

  const minuterie = setInterval(tour, intervalleMs);
  // Les tâches ne retiennent pas le processus : il peut s'arrêter normalement.
  minuterie.unref();
  const premier = setTimeout(tour, Math.min(intervalleMs, 1000));
  premier.unref();

  const arreter: ArreterTaches = async () => {
    if (arretEnCours) return arretEnCours;
    arretEnCours = (async () => {
      arrete = true;
      clearInterval(minuterie);
      clearTimeout(premier);
      if (enCours) await enCours;
      if (planificateurDuProcessus()?.arreter === arreter) rangerPlanificateur(undefined);
    })();
    return arretEnCours;
  };

  rangerPlanificateur({ arreter });
  return arreter;
}
