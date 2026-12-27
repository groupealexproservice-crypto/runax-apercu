/**
 * Poste de pilotage. Les chiffres viennent des séances notées.
 * - Une alerte de santé (lib/domain/pilotage.ts, CODES_ALERTE_SANTE) n'est calculée qu'avec l'accord « recuperation ».
 * - Une décision de coach change le statut de l'alerte et peut écrire dans le fil. Elle ne change aucun programme.
 */

import { coachSuitAthlete, debutDuSuivi, duSuivi, instantDuSuivi, suiviActifDe, suiviEnCours } from './acces-coach';
import { randomUUID } from 'node:crypto';
import { doublonsParmi } from '@/lib/domain/doublons';
import { validerMessage } from '@/lib/domain/messages-coach';
import {
  alerteOuverte,
  CODES_ALERTE_SANTE,
  decisionCoach,
  LIMITES_RAPPEL,
  MOTIFS_IGNORE,
  motifRappel,
  signauxDeSuivi,
  statutInitial,
  syntheseHebdo,
  type DecisionCoach,
  type SeancePilotage,
  type SignalPilotage,
} from '@/lib/domain/pilotage';
import { signauxRecuperation } from '@/lib/domain/recuperation';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type {
  AffectationStockee,
  AlerteSuiviStockee,
  ConsentementStocke,
  PreferenceRappelStockee,
  RappelEnvoyeStocke,
  SortieStockee,
} from './modele';
import { accordRecuperationEnCours, accordRenouvele, deriveSanteVisible, sousAccord, versBilan } from './recuperation';

/** Au plus une actualisation par heure et par compte, et au plus ce nombre de comptes par tour de la tâche planifiée. */
export const PILOTAGE_INTERVALLE_MS = 60 * 60 * 1000;
export const PILOTAGE_COMPTES_PAR_TOUR = 200;

/** Séances lues par les alertes. Une sortie venue de deux sources garde sa marque : elle ne compte qu'une fois. */
function seancesDe(sorties: readonly SortieStockee[]): SeancePilotage[] {
  const doublons = doublonsParmi(sorties);
  return sorties.map((sortie) => ({
    date: sortie.date,
    rpe: sortie.rpe,
    dureeS: sortie.dureeS,
    ressenti: sortie.ressenti,
    notes: sortie.notes,
    doublonDe: doublons.get(sortie.id) ?? null,
  }));
}

/** Les sorties Strava restent dans le journal de l'athlète. Le coach et les alertes ne les lisent pas. */
function visiblesCoach(sorties: readonly SortieStockee[]): SortieStockee[] {
  return sorties.filter((sortie) => sortie.origine !== 'strava');
}

/** Ce que le coach de ce suivi peut lire et décider : ses alertes, et celles de santé de l'accord en cours seulement. */
function alerteDuSuivi(suivi: AffectationStockee, accord: ConsentementStocke | null) {
  return (alerte: AlerteSuiviStockee): boolean =>
    duSuivi(suivi, alerte) && deriveSanteVisible(accord, alerte.code, alerte);
}
async function programmePublie(d: Depots, athleteId: string): Promise<boolean> {
  return (await d.programmes.pourAthlete(athleteId)).some((programme) => programme.statut === 'publie');
}

type Signal = Pick<SignalPilotage, 'code' | 'detail'>;
/** Signal du jour, et le suivi dont il relève : null quand il vient au moins en partie de données d'avant. */
type SignalDuJour = Signal & { affectationId: string | null };

/** Jours que lit un signal qui dépend aussi de l'absence de séances ou d'une comparaison entre deux semaines. */
const JOURS_COUVERTS: Partial<Record<Signal['code'], number>> = { 'charge-hausse': 14, silence: 7 };

/** Le suivi a commencé avant le premier jour lu : une semaine entamée passerait sinon pour une semaine calme. */
function suiviCouvre(suivi: AffectationStockee, code: Signal['code'], aujourdhui: string): boolean {
  const jours = JOURS_COUVERTS[code];
  return jours === undefined || dateDuJour(new Date(debutDuSuivi(suivi))) <= ajouterJoursIso(aujourdhui, -jours);
}

/**
 * Signaux du jour : ceux des séances, et ceux de santé seulement avec l'accord « recuperation » en cours. Après un
 * renouvellement, les bilans et les textes d'avant n'en ouvrent plus : l'alerte serait nouvelle, pas ce qu'elle révèle.
 *
 * Avec un coach, lui reviennent les signaux tirés des seules données de son suivi. Le journal complet n'y ajoute ni n'y
 * retire rien : sa sortie privée se devinerait à une alerte absente. Un signal qui compare des semaines ou constate un
 * silence attend que le suivi les couvre (JOURS_COUVERTS). Les autres signaux du journal complet restent à la personne.
 */
async function signauxDuJour(
  d: Depots,
  usagerId: string,
  sorties: readonly SortieStockee[],
  aujourdhui: string,
  suivi: AffectationStockee | null,
): Promise<SignalDuJour[]> {
  const accord = await accordRecuperationEnCours(d, usagerId);
  const renouvele = accord !== null && (await accordRenouvele(d, usagerId));
  const publie = await programmePublie(d, usagerId);
  const bilans = accord
    ? (await d.bilansRecuperation.deAthlete(usagerId)).filter((bilan) => sousAccord(accord, bilan))
    : [];
  const texte = (sortie: SortieStockee, champ: 'ressenti' | 'notes') =>
    renouvele && sortie.accordsNotes?.[champ] !== accord.id ? '' : sortie[champ];

  const calculer = (
    retenue: (ligne: { affectationId?: string | null }) => boolean,
    couvert: (signal: Signal) => boolean = () => true,
  ): Signal[] => {
    const seances = seancesDe(
      sorties
        .filter(retenue)
        .map((sortie) => ({ ...sortie, ressenti: texte(sortie, 'ressenti'), notes: texte(sortie, 'notes') })),
    );
    const signaux: Signal[] = signauxDeSuivi(seances, aujourdhui, publie).filter(couvert);
    if (!accord) return signaux.filter((signal) => !CODES_ALERTE_SANTE.includes(signal.code));
    const codes = signaux.map((signal) => signal.code);
    return [...signaux, ...signauxRecuperation(bilans.filter(retenue).map(versBilan), aujourdhui, codes)];
  };

  const propres = suivi
    ? calculer(
        (ligne) => duSuivi(suivi, ligne),
        ({ code }) => suiviCouvre(suivi, code, aujourdhui),
      )
    : [];
  return [
    ...propres.map((signal) => ({ ...signal, affectationId: suivi?.id ?? null })),
    ...calculer(() => true)
      .filter(({ code }) => !propres.some((propre) => propre.code === code))
      .map((signal) => ({ ...signal, affectationId: null })),
  ];
}

/** Recalcule la synthèse, ouvre les alertes manquantes et le rappel dû. N'écrit aucun programme. */
export async function actualiserCompte(
  d: Depots,
  usagerId: string,
  aujourdhui: string,
  maintenant: string,
): Promise<void> {
  if (!(await d.usagers.verrouiller(usagerId))) return;
  const sorties = await d.sorties.deAuteur(usagerId);
  const pourAlerte = visiblesCoach(sorties);
  const synthese = syntheseHebdo(seancesDe(pourAlerte), aujourdhui);
  await d.synthesesHebdo.enregistrer({
    usagerId,
    fin: synthese.fin,
    seancesRpe: synthese.seancesRpe,
    charge: synthese.charge,
    suffisant: synthese.suffisant,
    calculeLe: maintenant,
  });

  const suivi = await suiviEnCours(d, usagerId);
  const accord = await accordRecuperationEnCours(d, usagerId);
  const deja = await d.alertesSuivi.deAthlete(usagerId);
  // « À valider par le coach » seulement pour les alertes du suivi en cours. Une alerte de santé masquée par un retrait
  // d'accord garde son statut : seul le suivi compte ici.
  const aValider = deja.filter((alerte) => alerte.statut === 'a_valider_coach');
  const siennes = suivi ? deja.filter((alerte) => duSuivi(suivi, alerte)) : [];
  const aRendre = aValider.some((alerte) => !siennes.includes(alerte));
  if (aRendre) await d.alertesSuivi.rendreDetectees(usagerId);
  const aPromouvoir = siennes.filter(
    (alerte) =>
      (aRendre && alerte.statut === 'a_valider_coach') ||
      (alerte.statut === 'detectee' && deriveSanteVisible(accord, alerte.code, alerte)),
  );
  for (const alerte of aPromouvoir) await d.alertesSuivi.promouvoir(alerte.id);

  for (const signal of await signauxDuJour(d, usagerId, pourAlerte, aujourdhui, suivi)) {
    const { code, detail, affectationId } = signal;
    const consentementId = CODES_ALERTE_SANTE.includes(code) ? (accord?.id ?? null) : null;
    // Une alerte ouverte reste la même ; une alerte décidée aujourd'hui, même ouverte un autre jour, ne se rouvre pas.
    // Pour un signal du suivi, seules les alertes de ce suivi comptent ; pour les autres, toutes celles que la personne
    // voit. Une alerte d'un accord précédent, qu'elle ne voit plus, ne retient rien, même ouverte le même jour.
    const dejaTraitee = deja.some(
      (alerte) =>
        alerte.code === code &&
        (affectationId === null || alerte.affectationId === affectationId) &&
        deriveSanteVisible(accord, code, alerte) &&
        (alerteOuverte(alerte.statut) ||
          alerte.fenetreFin === aujourdhui ||
          (alerte.decideeLe !== null && dateDuJour(new Date(alerte.decideeLe)) === aujourdhui)),
    );
    if (dejaTraitee) continue;
    await d.alertesSuivi.inserer({
      id: randomUUID(),
      athleteId: usagerId,
      code,
      statut: statutInitial(affectationId !== null),
      fenetreFin: aujourdhui,
      detail,
      detecteeLe: suivi ? instantDuSuivi(suivi, new Date(maintenant)) : maintenant,
      decideeLe: null,
      motifDecision: null,
      affectationId,
      consentementId,
    });
  }

  const preference = await d.preferencesRappels.de(usagerId);
  if (!preference?.actif) return;
  const seuil = ajouterJoursIso(aujourdhui, -preference.delaiJours);
  const recente = sorties.some((sortie) => sortie.date > seuil && sortie.date <= aujourdhui);
  if (recente) return;
  const dernier = await d.rappelsEnvoyes.dernier(usagerId);
  if (dernier && dateDuJour(new Date(dernier.creeLe)) > seuil) return;
  await d.rappelsEnvoyes.inserer({
    id: randomUUID(),
    usagerId,
    creeLe: maintenant,
    luLe: null,
    motif: motifRappel(preference.delaiJours),
  });
}

/**
 * Tour de la tâche planifiée. Seuls les comptes qui ont un suivi actif ou un rappel demandé sont relus, chacun au plus
 * une fois par heure (date de la dernière synthèse), les plus anciens d'abord, et au plus PILOTAGE_COMPTES_PAR_TOUR par
 * tour : la tâche tourne chaque minute et ne relit plus tous les comptes à chaque fois. Les autres comptes sont
 * actualisés à l'ouverture de leur poste (posteDe). Un compte en échec n'arrête pas les suivants ; son erreur est
 * signalée à la fin. Renvoie le nombre de comptes actualisés.
 */
export async function actualiserPilotage(options: OptionsStockage = {}): Promise<number> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  const aujourdhui = dateDuJour(instant);
  const depuis = new Date(instant.getTime() - PILOTAGE_INTERVALLE_MS);
  const dus = await stockage.lire((d) => d.synthesesHebdo.aActualiser(depuis, PILOTAGE_COMPTES_PAR_TOUR));
  const erreurs: unknown[] = [];
  for (const id of dus) {
    try {
      await stockage.transaction((d) => actualiserCompte(d, id, aujourdhui, instant.toISOString()));
    } catch (erreur) {
      erreurs.push(erreur);
    }
  }
  if (erreurs.length > 0) throw erreurs[0];
  return dus.length;
}

export interface PostePilotage {
  synthese: { fin: string; seancesRpe: number; charge: number | null; suffisant: boolean };
  alertes: AlerteSuiviStockee[];
  preference: PreferenceRappelStockee | null;
  rappels: RappelEnvoyeStocke[];
}

/** Ouvre le poste de la personne et le remet à jour depuis son journal. */
export async function posteDe(usagerId: string, options?: OptionsStockage): Promise<PostePilotage> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  const aujourdhui = dateDuJour(instant);
  await stockage.transaction((d) => actualiserCompte(d, usagerId, aujourdhui, instant.toISOString()));
  return stockage.lire((d) => lirePosteDans(d, usagerId, aujourdhui));
}

async function lirePosteDans(d: Depots, usagerId: string, aujourdhui: string): Promise<PostePilotage> {
  const accord = await accordRecuperationEnCours(d, usagerId);
  return {
    synthese: (await d.synthesesHebdo.de(usagerId, aujourdhui)) ?? {
      fin: aujourdhui,
      seancesRpe: 0,
      charge: null,
      suffisant: false,
    },
    alertes: (await d.alertesSuivi.deAthlete(usagerId)).filter((a) => deriveSanteVisible(accord, a.code, a)),
    preference: await d.preferencesRappels.de(usagerId),
    rappels: await d.rappelsEnvoyes.deUsager(usagerId),
  };
}

/** Le détail coach ne réutilise pas la lecture propriétaire sans vérifier son acteur à nouveau. */
export async function postePourCoach(
  coachId: string,
  athleteId: string,
  options?: OptionsStockage,
): Promise<Pick<PostePilotage, 'alertes'> | null> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  const aujourdhui = dateDuJour(instant);
  const autorise = await stockage.transaction(async (d) => {
    if (!(await coachSuitAthlete(d, coachId, athleteId))) return false;
    await actualiserCompte(d, athleteId, aujourdhui, instant.toISOString());
    return true;
  });
  if (!autorise) return null;
  return stockage.lire(async (d) => {
    const suivi = await suiviActifDe(d, coachId, athleteId);
    if (!suivi) return null;
    const accord = await accordRecuperationEnCours(d, athleteId);
    return { alertes: (await d.alertesSuivi.deAthlete(athleteId)).filter(alerteDuSuivi(suivi, accord)) };
  });
}

export async function definirPreferenceRappel(
  usagerId: string,
  actif: boolean,
  delaiJours: number,
  options?: OptionsStockage,
): Promise<void> {
  if (!Number.isInteger(delaiJours) || delaiJours < LIMITES_RAPPEL.min || delaiJours > LIMITES_RAPPEL.max) {
    throw ErreurMetier.traduite('coaching.reminder.delay');
  }
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.parId(usagerId))) throw ErreurMetier.traduite('coaching.reminder.accountMissing');
    await d.preferencesRappels.enregistrer({ usagerId, actif, delaiJours, misAJourLe: maintenant });
  });
}

export async function marquerRappelLu(usagerId: string, rappelId: string, options?: OptionsStockage): Promise<void> {
  const luLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const rappel = (await d.rappelsEnvoyes.deUsager(usagerId)).find((candidat) => candidat.id === rappelId);
    if (!rappel) throw ErreurMetier.traduite('coaching.reminder.notFound');
    await d.rappelsEnvoyes.marquerLu(rappelId, luLe);
  });
}

/**
 * Alertes à examiner de chaque personne suivie par ce coach, par affectation active. Lecture seule : le calcul se fait
 * à l'ouverture d'un suivi (posteDe) et par la tâche planifiée.
 */
export async function alertesDesAthletes(
  coachId: string,
  options?: OptionsStockage,
): Promise<Map<string, AlerteSuiviStockee[]>> {
  return stockageDe(options).lire(async (d) => {
    const parAffectation = new Map<string, AlerteSuiviStockee[]>();
    if (!(await d.coachs.parUsager(coachId))) return parAffectation;
    for (const affectation of await d.affectations.deCoach(coachId)) {
      if (affectation.statut !== 'active') continue;
      const accord = await accordRecuperationEnCours(d, affectation.athleteId);
      const alertes = await d.alertesSuivi.deAthlete(affectation.athleteId);
      const lisible = alerteDuSuivi(affectation, accord);
      parAffectation.set(
        affectation.id,
        alertes.filter((alerte) => alerteOuverte(alerte.statut) && lisible(alerte)),
      );
    }
    return parAffectation;
  });
}

/**
 * Décision du coach. Le programme publié n'est pas lu pour être modifié. Valider écrit un message dans le fil ; ajuster
 * et ignorer n'écrivent rien. Les refus sont traduits (messages/*.json, « coaching.alert »). Renvoie le suivi concerné :
 * la page sait où revenir sans se fier aux champs du formulaire.
 */
export async function deciderAlerte(
  coachId: string,
  alerteId: string,
  decision: DecisionCoach,
  note: string,
  options?: OptionsStockage,
): Promise<{ affectationId: string; athleteId: string }> {
  const motif = decision === 'ignoree' ? note.trim() : '';
  if (decision === 'ignoree' && motif === '') throw ErreurMetier.traduite('coaching.alert.reason');
  if (decision === 'ignoree' && !MOTIFS_IGNORE.includes(motif)) {
    throw ErreurMetier.traduite('coaching.alert.unknownReason');
  }
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const alerte = await d.alertesSuivi.de(alerteId);
    if (!alerte) throw ErreurMetier.traduite('coaching.alert.notFound');
    if (!(await d.usagers.verrouiller(alerte.athleteId))) throw ErreurMetier.traduite('coaching.alert.notFound');
    const courante = await d.alertesSuivi.de(alerteId);
    if (!courante) throw ErreurMetier.traduite('coaching.alert.notFound');
    const affectation = (await d.affectations.deAthlete(courante.athleteId)).find(
      (candidat) => candidat.coachId === coachId && candidat.statut === 'active',
    );
    if (!affectation) throw ErreurMetier.traduite('coaching.alert.notYours');
    // Point de sérialisation avec la fin d'affectation : relire la ligne sous verrou avant toute décision.
    const suiviActif = await d.affectations.parId(affectation.id, { verrouiller: true });
    if (
      !suiviActif ||
      suiviActif.coachId !== coachId ||
      suiviActif.athleteId !== courante.athleteId ||
      suiviActif.statut !== 'active' ||
      !(await d.coachs.parUsager(coachId))
    ) {
      throw ErreurMetier.traduite('coaching.alert.notYours');
    }
    // Même verrou du compte que le retrait : une alerte d'un suivi précédent, ou de santé d'une ancienne période
    // d'accord, n'est plus décidée.
    const accord = await accordRecuperationEnCours(d, courante.athleteId);
    if (!alerteDuSuivi(suiviActif, accord)(courante)) {
      throw ErreurMetier.traduite('coaching.alert.notFound');
    }
    if (!alerteOuverte(courante.statut)) throw ErreurMetier.traduite('coaching.alert.alreadyDecided');
    const suivi = { affectationId: affectation.id, athleteId: courante.athleteId };
    const decideeLe = instantDuSuivi(suiviActif, maintenant);
    const statut =
      decision === 'validee' || decision === 'validee_envoyee'
        ? 'validee'
        : decision === 'ajustee' || decision === 'ajustee_envoyee'
          ? 'ajustee'
          : 'ignoree';
    if (!(await d.alertesSuivi.decider(alerteId, statut, decideeLe, statut === 'ignoree' ? motif : null))) {
      throw ErreurMetier.traduite('coaching.alert.alreadyDecided');
    }
    // Ajuster ouvre le brouillon : aucun message n'est envoyé et aucun programme n'est publié.
    if (statut === 'ignoree' || statut === 'ajustee') return suivi;
    const validation = validerMessage(`${courante.detail} Le coach confirme l’alerte. Le programme n’est pas modifié.`);
    if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Message refusé.');
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId: courante.athleteId,
      coachId,
      auteurId: coachId,
      texte: validation.valeur,
      creeLe: decideeLe,
      alerteCode: courante.code,
      affectationId: suiviActif.id,
      consentementId: courante.consentementId ?? null,
    });
    return suivi;
  });
}

export function lireDecision(valeur: string): DecisionCoach {
  const decision = decisionCoach(valeur);
  if (!decision) throw ErreurMetier.traduite('coaching.alert.unknownDecision');
  return decision;
}
