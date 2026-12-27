/**
 * Poste de pilotage. Les chiffres viennent des séances notées.
 * - Une alerte de santé (lib/domain/pilotage.ts, CODES_ALERTE_SANTE) n'est calculée qu'avec l'accord « recuperation ».
 * - Une décision de coach change le statut de l'alerte et peut écrire dans le fil. Elle ne change aucun programme.
 */

import { randomUUID } from 'node:crypto';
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
import type { AlerteSuiviStockee, PreferenceRappelStockee, RappelEnvoyeStocke, SortieStockee } from './modele';
import { recuperationPermise, versBilan } from './recuperation';

/** Au plus une actualisation par heure et par compte, et au plus ce nombre de comptes par tour de la tâche planifiée. */
export const PILOTAGE_INTERVALLE_MS = 60 * 60 * 1000;
export const PILOTAGE_COMPTES_PAR_TOUR = 200;

function seanceDe(sortie: SortieStockee): SeancePilotage {
  return {
    date: sortie.date,
    rpe: sortie.rpe,
    dureeS: sortie.dureeS,
    ressenti: sortie.ressenti,
    notes: sortie.notes,
  };
}

/** Les sorties Strava restent dans le journal de l'athlète. Le coach et les alertes ne les lisent pas. */
function visiblesCoach(sorties: readonly SortieStockee[]): SortieStockee[] {
  return sorties.filter((sortie) => sortie.origine !== 'strava');
}

async function coachActif(d: Depots, athleteId: string): Promise<boolean> {
  return (await d.affectations.deAthlete(athleteId)).some((affectation) => affectation.statut === 'active');
}

async function programmePublie(d: Depots, athleteId: string): Promise<boolean> {
  return (await d.programmes.pourAthlete(athleteId)).some((programme) => programme.statut === 'publie');
}

/** Signaux du jour : ceux des séances, et ceux de santé seulement avec l'accord « recuperation » en cours. */
async function signauxDuJour(d: Depots, usagerId: string, seances: readonly SeancePilotage[], aujourdhui: string) {
  const signaux = signauxDeSuivi(seances, aujourdhui, await programmePublie(d, usagerId));
  if (!(await recuperationPermise(d, usagerId))) {
    return signaux.filter((signal) => !CODES_ALERTE_SANTE.includes(signal.code));
  }
  const bilans = (await d.bilansRecuperation.deAthlete(usagerId)).map(versBilan);
  const codes = signaux.map((signal) => signal.code);
  return [...signaux, ...signauxRecuperation(bilans, aujourdhui, codes)];
}

/**
 * Le coach peut-il lire et décider cette alerte ? Une alerte de santé demande l'accord « recuperation » à la version
 * actuelle du texte, comme la durée du sommeil (bilansPourCoach) : une alerte gardée sous un texte plus ancien reste
 * visible pour la personne seulement, jusqu'à son nouvel accord.
 */
function lisibleParCoach(alerte: AlerteSuiviStockee, recuperation: boolean): boolean {
  return recuperation || !CODES_ALERTE_SANTE.includes(alerte.code);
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
  const pourAlerte = visiblesCoach(sorties).map(seanceDe);
  const synthese = syntheseHebdo(pourAlerte, aujourdhui);
  await d.synthesesHebdo.enregistrer({
    usagerId,
    fin: synthese.fin,
    seancesRpe: synthese.seancesRpe,
    charge: synthese.charge,
    suffisant: synthese.suffisant,
    calculeLe: maintenant,
  });

  const actif = await coachActif(d, usagerId);
  const deja = await d.alertesSuivi.deAthlete(usagerId);
  for (const signal of await signauxDuJour(d, usagerId, pourAlerte, aujourdhui)) {
    // Une alerte ouverte reste la même ; une alerte décidée aujourd'hui, même ouverte un autre jour, ne se rouvre pas.
    const dejaTraitee = deja.some(
      (alerte) =>
        alerte.code === signal.code &&
        (alerteOuverte(alerte.statut) ||
          alerte.fenetreFin === aujourdhui ||
          (alerte.decideeLe !== null && dateDuJour(new Date(alerte.decideeLe)) === aujourdhui)),
    );
    if (dejaTraitee) continue;
    await d.alertesSuivi.inserer({
      id: randomUUID(),
      athleteId: usagerId,
      code: signal.code,
      statut: statutInitial(actif),
      fenetreFin: aujourdhui,
      detail: signal.detail,
      detecteeLe: maintenant,
      decideeLe: null,
      motifDecision: null,
    });
  }

  // « À valider par le coach » seulement tant qu'un coach suit la personne.
  if (!actif) await d.alertesSuivi.rendreDetectees(usagerId);
  for (const alerte of deja) {
    if (actif && alerte.statut === 'detectee') await d.alertesSuivi.promouvoir(alerte.id);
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
  synthese: { fin: string; seancesRpe: number; charge: number; suffisant: boolean };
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
  return stockage.lire(async (d) => ({
    synthese: (await d.synthesesHebdo.de(usagerId, aujourdhui)) ?? {
      fin: aujourdhui,
      seancesRpe: 0,
      charge: 0,
      suffisant: false,
    },
    alertes: await d.alertesSuivi.deAthlete(usagerId),
    preference: await d.preferencesRappels.de(usagerId),
    rappels: await d.rappelsEnvoyes.deUsager(usagerId),
  }));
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
 * Alertes à examiner de chaque personne suivie par ce coach, par affectation active, sans celles de santé quand
 * l'accord « recuperation » n'est pas en cours (lisibleParCoach). Lecture seule : le calcul se fait
 * à l'ouverture d'un suivi (posteDe) et par la tâche planifiée.
 */
export async function alertesDesAthletes(
  coachId: string,
  options?: OptionsStockage,
): Promise<Map<string, AlerteSuiviStockee[]>> {
  return stockageDe(options).lire(async (d) => {
    const parAffectation = new Map<string, AlerteSuiviStockee[]>();
    for (const affectation of await d.affectations.deCoach(coachId)) {
      if (affectation.statut !== 'active') continue;
      const alertes = await d.alertesSuivi.deAthlete(affectation.athleteId);
      const recuperation = await recuperationPermise(d, affectation.athleteId);
      parAffectation.set(
        affectation.id,
        alertes.filter((alerte) => alerteOuverte(alerte.statut) && lisibleParCoach(alerte, recuperation)),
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
  const decideeLe = maintenantDe(options).toISOString();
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
    if (!lisibleParCoach(courante, await recuperationPermise(d, courante.athleteId))) {
      throw ErreurMetier.traduite('coaching.alert.notFound');
    }
    if (!alerteOuverte(courante.statut)) throw ErreurMetier.traduite('coaching.alert.alreadyDecided');
    const suivi = { affectationId: affectation.id, athleteId: courante.athleteId };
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
