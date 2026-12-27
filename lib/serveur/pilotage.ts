/**
 * Poste de pilotage. Les chiffres viennent des séances notées.
 * - Une alerte de santé (lib/domain/pilotage.ts, CODES_ALERTE_SANTE) n'est calculée qu'avec l'accord « recuperation ».
 * - Une décision de coach change le statut de l'alerte et peut écrire dans le fil. Elle ne change aucun programme.
 */

import { coachSuitAthlete, dateDuSuivi, instantDuSuivi, suiviActifDe } from './acces-coach';
import { randomUUID } from 'node:crypto';
import { doublonsParmi } from '@/lib/domain/doublons';
import type { Consentement } from '@/lib/domain/consentements';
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
} from '@/lib/domain/pilotage';
import { signauxRecuperation } from '@/lib/domain/recuperation';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type {
  AffectationStockee,
  AlerteSuiviStockee,
  PreferenceRappelStockee,
  RappelEnvoyeStocke,
  SortieStockee,
} from './modele';
import {
  accordRecuperationEnCours,
  accordRenouvele,
  deriveSanteVisible,
  saisiSousAccord,
  versBilan,
} from './recuperation';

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

/** Suivi actif de la personne, quel que soit le coach : la base n'en permet qu'un à la fois. */
async function suiviEnCours(d: Depots, athleteId: string): Promise<AffectationStockee | null> {
  return (await d.affectations.deAthlete(athleteId)).find((affectation) => affectation.statut === 'active') ?? null;
}

/** Ce que le coach de ce suivi peut lire et décider : jamais une alerte détectée avant le début du suivi. */
function alerteDuSuivi(suivi: AffectationStockee, accord: Consentement | null) {
  return ({ code, detecteeLe }: AlerteSuiviStockee): boolean =>
    dateDuSuivi(suivi, detecteeLe) && deriveSanteVisible(accord, code, detecteeLe);
}

async function programmePublie(d: Depots, athleteId: string): Promise<boolean> {
  return (await d.programmes.pourAthlete(athleteId)).some((programme) => programme.statut === 'publie');
}

/**
 * Signaux du jour : ceux des séances, et ceux de santé seulement avec l'accord « recuperation » en cours. Après un
 * renouvellement, les bilans et les notes d'avant n'en ouvrent plus : l'alerte serait nouvelle, pas ce qu'elle révèle.
 */
async function signauxDuJour(d: Depots, usagerId: string, sorties: readonly SortieStockee[], aujourdhui: string) {
  const accord = await accordRecuperationEnCours(d, usagerId);
  const trierNotes = accord !== null && (await accordRenouvele(d, usagerId));
  const seances = seancesDe(
    sorties.map((sortie) =>
      trierNotes && !saisiSousAccord(accord, sortie.modifieLe) ? { ...sortie, ressenti: '', notes: '' } : sortie,
    ),
  );
  const signaux = signauxDeSuivi(seances, aujourdhui, await programmePublie(d, usagerId));
  if (!accord) return signaux.filter((signal) => !CODES_ALERTE_SANTE.includes(signal.code));
  const bilans = (await d.bilansRecuperation.deAthlete(usagerId))
    .filter((bilan) => saisiSousAccord(accord, bilan.saisiLe))
    .map(versBilan);
  const codes = signaux.map((signal) => signal.code);
  return [...signaux, ...signauxRecuperation(bilans, aujourdhui, codes)];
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
  // Avec un coach, seules les alertes de son suivi comptent : une plus ancienne, qu'il ne voit pas, ne bloque rien.
  const dejaVisibles = deja.filter(
    suivi ? alerteDuSuivi(suivi, accord) : (a) => deriveSanteVisible(accord, a.code, a.detecteeLe),
  );
  // « À valider par le coach » seulement pour les alertes du suivi en cours. Une alerte de santé masquée par un retrait
  // d'accord garde son statut : seul le suivi compte ici. À faire avant d'ouvrir les nouvelles, que cette remise toucherait aussi.
  const duSuivi = (alerte: AlerteSuiviStockee) => suivi !== null && dateDuSuivi(suivi, alerte.detecteeLe);
  const aValider = deja.filter((alerte) => alerte.statut === 'a_valider_coach');
  const aRendre = aValider.some((alerte) => !duSuivi(alerte));
  if (aRendre) await d.alertesSuivi.rendreDetectees(usagerId);
  const aPromouvoir = [
    ...(aRendre ? aValider.filter(duSuivi) : []),
    ...(suivi ? dejaVisibles.filter((alerte) => alerte.statut === 'detectee') : []),
  ];
  for (const alerte of aPromouvoir) await d.alertesSuivi.promouvoir(alerte.id);

  for (const signal of await signauxDuJour(d, usagerId, pourAlerte, aujourdhui)) {
    // Une alerte ouverte reste la même ; une alerte décidée aujourd'hui, même ouverte un autre jour, ne se rouvre pas.
    // Une ancienne ligne masquée ne bloque pas les nouveaux signaux après réaccord. On conserve toutefois
    // une seule détection par code/jour, notamment la contrainte d'unicité des alertes ouvertes. Une alerte déjà décidée
    // dans un suivi précédent ne retient rien : le nouveau suivi a droit à son propre signal.
    const dejaTraitee =
      deja.some(
        (alerte) =>
          alerte.code === signal.code &&
          alerte.fenetreFin === aujourdhui &&
          (alerteOuverte(alerte.statut) || suivi === null || dateDuSuivi(suivi, alerte.detecteeLe)),
      ) ||
      dejaVisibles.some(
        (alerte) =>
          alerte.code === signal.code &&
          (alerteOuverte(alerte.statut) ||
            (alerte.decideeLe !== null && dateDuJour(new Date(alerte.decideeLe)) === aujourdhui)),
      );
    if (dejaTraitee) continue;
    await d.alertesSuivi.inserer({
      id: randomUUID(),
      athleteId: usagerId,
      code: signal.code,
      statut: statutInitial(suivi !== null),
      fenetreFin: aujourdhui,
      detail: signal.detail,
      detecteeLe: suivi ? instantDuSuivi(suivi, new Date(maintenant)) : maintenant,
      decideeLe: null,
      motifDecision: null,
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
    alertes: (await d.alertesSuivi.deAthlete(usagerId)).filter((a) => deriveSanteVisible(accord, a.code, a.detecteeLe)),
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
      const duSuivi = alerteDuSuivi(affectation, accord);
      parAffectation.set(
        affectation.id,
        alertes.filter((alerte) => alerteOuverte(alerte.statut) && duSuivi(alerte)),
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
    });
    return suivi;
  });
}

export function lireDecision(valeur: string): DecisionCoach {
  const decision = decisionCoach(valeur);
  if (!decision) throw ErreurMetier.traduite('coaching.alert.unknownDecision');
  return decision;
}
