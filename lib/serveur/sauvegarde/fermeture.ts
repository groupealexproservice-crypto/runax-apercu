/**
 * Reprise sans preuve des retraits (SEC-P0-B) : dans la copie restaurée, tout accès qui a pu être retiré depuis la
 * sauvegarde est fermé. Rien n'a besoin de se souvenir des retraits, puisque rien ne revient ouvert.
 *
 * EFFET dit, pour chaque collection, ce que la reprise en fait ; le type oblige à classer toute nouvelle collection.
 * docs/operations/sec-p0b-matrice-reprise.md en donne la lecture et les limites. Cette étape ne lève jamais la
 * quarantaine, et un compte supprimé depuis la sauvegarde garde sa commande (suppressions.ts) : son contenu reste dans la
 * copie tant qu'elle n'a pas été passée.
 */
import { affectationOuverte } from '@/lib/domain/coaching';
import { terminerSuiviDans } from '../coaching';
import { retirerConsentementDans } from '../consentements';
import type { Depots, Stockage } from '../depots';
import { comptesTousFictifs } from '../migration/transfert';
import type { Donnees } from '../modele';
import { suspendreOrganisations } from '../organisations';
import { ErreurSauvegarde } from './types';

/**
 * - `fermee` : ce qui ouvrait un accès y est retiré ou coupé.
 * - `cachee` : son contenu reste, mais plus personne d'autre que son auteur ou l'équipe ne l'atteint. Les commentaires,
 *   rangés dans les sorties, sont suspendus : l'équipe elle-même ne les lit que sous un signalement ouvert.
 * - `perdue` : une décision prise depuis la sauvegarde n'y est pas, et rien ne permet de la retrouver.
 * - `sans-acces` : n'ouvre rien par elle-même.
 */
export type EffetReprise = 'fermee' | 'cachee' | 'perdue' | 'sans-acces';

export const EFFET_REPRISE: Record<Exclude<keyof Donnees, 'version' | 'reprise'>, EffetReprise> = {
  usagers: 'fermee',
  sessions: 'fermee',
  jetons: 'fermee',
  courriels: 'fermee',
  consentements: 'fermee',
  bilansRecuperation: 'fermee',
  alertesSuivi: 'fermee',
  coachs: 'fermee',
  affectations: 'fermee',
  programmes: 'fermee',
  partagesSuivi: 'fermee',
  labRapportsPartages: 'fermee',
  connexions: 'fermee',
  clubInvitations: 'fermee',
  marqueAcces: 'fermee',
  preferencesAvis: 'fermee',
  partenariats: 'fermee',
  stages: 'fermee',
  stageInterets: 'fermee',
  sorties: 'cachee',
  clubs: 'cachee',
  clubMembres: 'cachee',
  clubPublications: 'cachee',
  challenges: 'cachee',
  challengeParticipants: 'cachee',
  evenementsSportifs: 'cachee',
  evenementParticipants: 'cachee',
  messagesCoach: 'cachee',
  labAvis: 'cachee',
  labSelection: 'cachee',
  blocages: 'perdue',
  clubExclusions: 'perdue',
  decisions: 'perdue',
  signalements: 'perdue',
  campagneInscriptions: 'perdue',
  abonnements: 'perdue',
  sortiesEcartees: 'perdue',
  preferencesRappels: 'perdue',
  audit: 'sans-acces',
  plans: 'sans-acces',
  avisIncidents: 'sans-acces',
  profils: 'sans-acces',
  evenementsPaiement: 'sans-acces',
  synthesesHebdo: 'sans-acces',
  rappelsEnvoyes: 'sans-acces',
  campagnes: 'sans-acces',
  campagneRegles: 'sans-acces',
  campagnePeriodes: 'sans-acces',
  campagneContributions: 'sans-acces',
  campagneCompteurs: 'sans-acces',
  campagneAdmissibilites: 'sans-acces',
  receptions: 'sans-acces',
  avis: 'sans-acces',
  marques: 'sans-acces',
  lots: 'sans-acces',
  avantages: 'sans-acces',
  codesRemis: 'sans-acces',
  demandesPartenariat: 'sans-acces',
  concours: 'sans-acces',
  concoursValidations: 'sans-acces',
  tirages: 'sans-acces',
  gagnants: 'sans-acces',
  labProfils: 'sans-acces',
  labMesures: 'sans-acces',
  labPrevus: 'sans-acces',
  labCourses: 'sans-acces',
  labTests: 'sans-acces',
  labConditions: 'sans-acces',
  labComparaisons: 'sans-acces',
  labRapports: 'sans-acces',
  coachEchanges: 'sans-acces',
  chaussures: 'sans-acces',
  sortiesChaussures: 'sans-acces',
  revocations: 'sans-acces',
  objectifsCourse: 'sans-acces',
  stageJours: 'sans-acces',
  academieEssais: 'sans-acces',
  organisations: 'fermee',
  organisationMembres: 'fermee',
  organisationInvitations: 'fermee',
  organisationGestes: 'sans-acces',
  ajustementsAllure: 'sans-acces',
  referencesAllure: 'sans-acces',
  strategiesCourse: 'sans-acces',
  repetitionsCourse: 'sans-acces',
  facturesAbonnement: 'sans-acces',
  remboursementsAbonnement: 'sans-acces',
  relancesPaiement: 'sans-acces',
};

const ACCORDS_FERMES = ['sante', 'recuperation'] as const;
type AccordFerme = (typeof ACCORDS_FERMES)[number];

/** Accords de la copie dont le retrait est prouvé, par compte. */
export type RetraitsProuves = ReadonlyMap<string, ReadonlySet<AccordFerme>>;

/**
 * Données de santé à effacer de la copie. Fermer un accord ne les efface pas : elles restent, sans accès, dans la copie en
 * quarantaine. `tous` : tout le monde ; une liste : les seules personnes dont le retrait est prouvé.
 */
export type EffacementSante = 'aucun' | 'tous' | RetraitsProuves;

const ERREUR_REEL =
  'La copie contient des comptes qui ne sont pas fictifs (courriel en @example.test, pseudo en « test- ») : aucune donnée réelle ne peut être effacée ni fermée par cette commande. Rien n’a été écrit.';

/** Aucune reprise n'écrit sur des données réelles : décision du dirigeant du 27 décembre 2026 (docs/sauvegardes.md). */
export async function exigerCopieFictive(stockage: Stockage): Promise<void> {
  const usagers = await stockage.lire(async (d) => d.usagers.parIds(await d.usagers.identifiants()));
  if (!comptesTousFictifs({ usagers })) throw new ErreurSauvegarde(ERREUR_REEL, 'cible');
}

/**
 * Retraits explicites prouvés par l'ancienne base, même si un nouvel accord a suivi. Une cause inconnue ou un
 * renouvellement laisse les données en quarantaine. Un compte absent relève des suppressions.
 */
export async function retraitsDepuis(ancienne: Stockage, copie: Stockage): Promise<RetraitsProuves> {
  const retraits = new Map<string, Set<AccordFerme>>();
  for (const id of await copie.lire((d) => d.usagers.identifiants())) {
    const ouverts = (await copie.lire((d) => d.consentements.de(id))).filter((c) => c.retireLe === null);
    const historique = await ancienne.lire((d) => d.consentements.de(id));
    const explicites = new Set(
      historique.filter((c) => c.retireLe !== null && c.causeFin === 'retrait').map((c) => c.id),
    );
    const types = ACCORDS_FERMES.filter((type) => ouverts.some((c) => c.type === type && explicites.has(c.id)));
    if (types.length > 0) retraits.set(id, new Set(types));
  }
  return retraits;
}

/** Aucune empreinte scrypt n'a cette forme : aucun mot de passe ne la vérifie. La personne en choisit un nouveau. */
export const MOT_DE_PASSE_FERME = 'ferme-a-la-reprise';

/** Ce que la copie a encore d'ouvert : fermé par la commande, ou compté seulement, en essai. */
export interface BilanFermeture {
  comptes: number;
  motsDePasse: number;
  liens: number;
  courrielsEnAttente: number;
  accords: number;
  /** Sorties avec fréquence cardiaque et bilans de récupération à effacer : zéro sans effacement demandé. */
  donneesSante: number;
  suivis: number;
  coachs: number;
  profilsPublics: number;
  sortiesPartagees: number;
  connexions: number;
  avisParCourriel: number;
  invitations: number;
  accesMarques: number;
  partenariats: number;
  stages: number;
  demandesStage: number;
  /** Suspendus, jamais effacés : leur auteur les remet ou les efface (commentaires-suspendus.ts). */
  commentaires: number;
  /** Organisations ouvertes, appartenances en cours et invitations valables, ensemble. */
  organisations: number;
  contenusCollectifs: number;
  /** Avis d'incident « envoyés » dont des messages attendaient encore : la copie ne les enverra pas, l'équipe les refait. */
  avisIncident: number;
}

type Compteurs = Omit<BilanFermeture, 'comptes'>;

const RIEN: Compteurs = {
  motsDePasse: 0,
  liens: 0,
  courrielsEnAttente: 0,
  accords: 0,
  donneesSante: 0,
  suivis: 0,
  coachs: 0,
  profilsPublics: 0,
  sortiesPartagees: 0,
  connexions: 0,
  avisParCourriel: 0,
  invitations: 0,
  accesMarques: 0,
  partenariats: 0,
  stages: 0,
  demandesStage: 0,
  commentaires: 0,
  organisations: 0,
  contenusCollectifs: 0,
  avisIncident: 0,
};

async function fermerCompte(
  d: Depots,
  id: string,
  instant: string,
  ecrire: boolean,
  effacer: EffacementSante,
): Promise<Partial<Compteurs>> {
  // Le suivi avant le compte : même ordre de verrous que sa fin demandée par l'athlète.
  const suivis = (await d.affectations.deAthlete(id)).filter((a) => affectationOuverte(a.statut));
  if (ecrire) {
    for (const suivi of suivis) await terminerSuiviDans(d, id, suivi.id, new Date(instant));
    if (!(await d.usagers.verrouiller(id))) return { suivis: suivis.length };
  }
  const usager = await d.usagers.parId(id);
  if (!usager) return { suivis: suivis.length };
  const donnes = (await d.consentements.de(id)).filter((c) => c.retireLe === null);
  const jetons = await d.jetons.de(id);
  const courriels = (await d.courriels.de(id)).filter((c) => c.statut === 'en-attente' || c.statut === 'en-cours');
  const sorties = await d.sorties.deAuteur(id);
  const partagees = sorties.filter((s) => s.partage !== 'prive');
  const efface = (type: AccordFerme) =>
    effacer === 'tous' || (effacer !== 'aucun' && (effacer.get(id)?.has(type) ?? false));
  const donneesSante =
    (efface('sante') ? sorties.filter((s) => s.fcMoyenne !== null || s.fcMax !== null).length : 0) +
    (efface('recuperation') ? (await d.bilansRecuperation.deAthlete(id)).length : 0);
  const connexions = await d.connexions.compter({ usagerId: id, statut: 'active' });
  const avis = await d.preferencesAvis.compter({ usagerId: id, courriel: true });
  if (ecrire) {
    await d.sessions.supprimerDe(id);
    await d.jetons.supprimerDe(id);
    if (usager.motDePasse !== MOT_DE_PASSE_FERME) await d.usagers.modifierMotDePasse(id, MOT_DE_PASSE_FERME);
    if (usager.courrielEnAttente !== null) await d.usagers.definirCourrielEnAttente(id, null, null);
    if (usager.profilPublic) {
      const { pseudo, pseudoNormalise, biographie } = usager;
      await d.usagers.modifierProfil(id, { pseudo, pseudoNormalise, biographie, profilPublic: false });
    }
    for (const c of courriels) {
      await d.courriels.modifier(c.id, { statut: 'annule', traiteLe: instant, verrouilleLe: null, destinataire: null });
    }
    for (const type of ACCORDS_FERMES) {
      // Sans accord ouvert, l'effacement est refait : il ne laisse rien d'un retrait interrompu.
      if (efface(type)) await retirerConsentementDans(d, id, type, new Date(instant));
      else await d.consentements.retirer(id, type, instant);
    }
    for (const sortie of partagees) await d.sorties.definirPartage(sortie.id, 'prive', null);
    if (connexions > 0) {
      await d.connexions.modifier(
        { usagerId: id, statut: 'active' },
        { statut: 'retiree', retireeLe: instant, retireePar: 'personne' },
      );
    }
    if (avis > 0) await d.preferencesAvis.modifier({ usagerId: id }, { courriel: false, modifieLe: instant });
  }
  return {
    suivis: suivis.length,
    motsDePasse: usager.motDePasse === MOT_DE_PASSE_FERME ? 0 : 1,
    liens: jetons.length,
    courrielsEnAttente: courriels.length,
    accords: ACCORDS_FERMES.filter((type) => donnes.some((c) => c.type === type)).length,
    donneesSante,
    profilsPublics: usager.profilPublic ? 1 : 0,
    sortiesPartagees: partagees.length,
    connexions,
    avisParCourriel: avis,
  };
}

/**
 * Rôles et contenus à plusieurs. Clubs, challenges et événements sont masqués, les stages fermés aux demandes et les
 * partenariats retirés des pages : l'équipe les rouvre un à un. Une demande de stage laisse l'équipe écrire à la personne,
 * un commentaire se lit sur la sortie d'une autre : la copie ne dit pas qui les a retirés depuis, tous sont suspendus, sans
 * être effacés. Chacun refait sa demande, et remet ou efface ses commentaires. Une organisation se ferme avec ses
 * appartenances et ses invitations : chacun y revient par une nouvelle invitation.
 */
async function fermerCollectif(d: Depots, instant: string, ecrire: boolean): Promise<Partial<Compteurs>> {
  const coachs = await d.coachs.tous();
  const clubs = (await d.social.clubs()).filter((c) => !c.masque);
  const challenges = (await d.social.challenges()).filter((c) => !c.masque);
  const evenements = (await d.social.evenements()).filter((e) => !e.masque);
  const invitations = await d.clubInvitations.liste();
  const acces = await d.marqueAcces.liste();
  const partenariats = await d.partenariats.liste({ statut: 'approuve' });
  const stages = await d.stages.liste({ statut: 'publie' });
  const demandes = await d.stageInterets.compter({ suspendueLe: null });
  const commentaires = await d.sorties.compterCommentaires({ suspendus: false });
  const organisations = await suspendreOrganisations(d, instant, ecrire);
  if (ecrire) {
    for (const { usagerId } of coachs) await d.coachs.supprimer(usagerId);
    for (const { id } of clubs) await d.social.masquerClub(id, true);
    for (const { id } of challenges) await d.social.masquerChallenge(id, true);
    for (const { id } of evenements) await d.social.masquerEvenement(id, true);
    for (const { id } of invitations) await d.clubInvitations.supprimer({ id });
    for (const { marqueId, usagerId } of acces) await d.marqueAcces.supprimer({ marqueId, usagerId });
    for (const { id } of partenariats) {
      await d.partenariats.modifier({ id }, { statut: 'retire', approuveLe: null, modifieLe: instant });
    }
    for (const { id } of stages) {
      await d.stages.modifier({ id }, { statut: 'ferme', motifFermeture: 'closes', fermeLe: instant });
    }
    if (demandes > 0) await d.stageInterets.modifier({ suspendueLe: null }, { suspendueLe: instant });
    if (commentaires > 0) await d.sorties.suspendreCommentaires(instant);
  }
  return {
    coachs: coachs.length,
    invitations: invitations.length,
    accesMarques: acces.length,
    partenariats: partenariats.length,
    stages: stages.length,
    demandesStage: demandes,
    commentaires,
    organisations,
    contenusCollectifs: clubs.length + challenges.length + evenements.length,
  };
}

/** Au-delà de ce qu'une équipe envoie en 60 jours, la durée de garde d'un avis envoyé. */
const AVIS_LUS = 10_000;

/** Compté avant toute fermeture : chaque compte fermé annule ses messages. */
async function avisEnCoursDEnvoi(d: Depots): Promise<number> {
  let nombre = 0;
  for (const avis of await d.avisIncidents.recents(AVIS_LUS)) {
    if (avis.statut !== 'envoye') continue;
    const bilan = await d.courriels.bilanAvis(avis.id);
    if (bilan['en-attente'] + bilan['en-cours'] > 0) nombre += 1;
  }
  return nombre;
}

/** Une transaction par compte, puis une pour les contenus à plusieurs : interrompue, la commande se relance et reprend. */
export async function fermerAcces(
  stockage: Stockage,
  options: { essai?: boolean; maintenant?: Date; effacerSante?: EffacementSante } = {},
): Promise<BilanFermeture> {
  const instant = (options.maintenant ?? new Date()).toISOString();
  const ecrire = !options.essai;
  if (ecrire) await exigerCopieFictive(stockage);
  const passer = <T>(action: (d: Depots) => Promise<T>) =>
    ecrire ? stockage.transaction(action) : stockage.lire(action);
  const comptes = await stockage.lire((d) => d.usagers.identifiants());
  const avisIncident = await stockage.lire(avisEnCoursDEnvoi);
  const bilan: BilanFermeture = { comptes: comptes.length, ...RIEN, avisIncident };
  const ajouter = (partie: Partial<Compteurs>) => {
    for (const cle of Object.keys(partie) as (keyof Compteurs)[]) bilan[cle] += partie[cle] ?? 0;
  };
  for (const id of comptes)
    ajouter(await passer((d) => fermerCompte(d, id, instant, ecrire, options.effacerSante ?? 'aucun')));
  ajouter(await passer((d) => fermerCollectif(d, instant, ecrire)));
  return bilan;
}
