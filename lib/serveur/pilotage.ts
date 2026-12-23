/**
 * Poste de pilotage. Les chiffres viennent des séances notées.
 * Une décision de coach change le statut de l'alerte et peut écrire dans le fil. Elle ne change aucun programme.
 */

import { randomUUID } from 'node:crypto';
import { validerMessage } from '@/lib/domain/messages-coach';
import {
  alerteOuverte,
  decisionCoach,
  MOTIFS_IGNORE,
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
import { accordRecuperationActif, versBilan } from './recuperation';

/** Au plus une actualisation par heure et par compte, et au plus ce nombre de comptes par tour de la tâche planifiée. */
export const PILOTAGE_INTERVALLE_MS = 60 * 60 * 1000;
export const PILOTAGE_COMPTES_PAR_TOUR = 200;

const DELAI_MIN = 1;
const DELAI_MAX = 14;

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
  // Sans l'accord « recuperation », aucune alerte de santé n'est calculée (migration 0019).
  const bilans = (await accordRecuperationActif(d, usagerId))
    ? (await d.bilansRecuperation.deAthlete(usagerId)).map(versBilan)
    : [];
  await d.synthesesHebdo.enregistrer({
    usagerId,
    fin: synthese.fin,
    seancesRpe: synthese.seancesRpe,
    charge: synthese.charge,
    suffisant: synthese.suffisant,
    calculeLe: maintenant,
  });

  const actif = await coachActif(d, usagerId);
  const publie = await programmePublie(d, usagerId);
  const deja = await d.alertesSuivi.deAthlete(usagerId);
  const signauxCharge = signauxDeSuivi(pourAlerte, aujourdhui, publie);
  const signaux = [
    ...signauxCharge,
    ...signauxRecuperation(
      bilans,
      aujourdhui,
      signauxCharge.map((signal) => signal.code),
    ).map((signal) => ({ code: signal.code, detail: signal.detail, immediat: signal.rouge })),
  ];
  for (const signal of signaux) {
    const ouverte = deja.find((alerte) => alerte.code === signal.code && alerteOuverte(alerte.statut));
    if (ouverte) {
      // Une alerte ne passe « à valider par le coach » que si un coach suit la personne.
      if (actif && ouverte.statut === 'detectee') await d.alertesSuivi.promouvoir(ouverte.id);
      continue;
    }
    const dejaDecideeAujourdhui = deja.some(
      (alerte) => alerte.code === signal.code && alerte.fenetreFin === aujourdhui && !alerteOuverte(alerte.statut),
    );
    if (dejaDecideeAujourdhui) continue;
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

  if (actif) {
    for (const alerte of deja) {
      if (alerte.statut === 'detectee') await d.alertesSuivi.promouvoir(alerte.id);
    }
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
    motif: `Aucune séance notée depuis ${preference.delaiJours} jours.`,
  });
}

/**
 * Tour de la tâche planifiée. Seuls les comptes qui ont un suivi actif ou un rappel demandé sont relus, chacun au plus
 * une fois par heure (date de la dernière synthèse), les plus anciens d'abord, et au plus PILOTAGE_COMPTES_PAR_TOUR par
 * tour : la tâche tourne chaque minute et ne relit plus tous les comptes à chaque fois. Les autres comptes sont
 * actualisés à l'ouverture de leur poste (posteDe). Renvoie le nombre de comptes actualisés.
 */
export async function actualiserPilotage(options: OptionsStockage = {}): Promise<number> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  const aujourdhui = dateDuJour(instant);
  const maintenant = instant.toISOString();
  const seuil = instant.getTime() - PILOTAGE_INTERVALLE_MS;
  const dus = await stockage.lire(async (d) => {
    const candidats = new Set<string>();
    for (const affectation of await d.affectations.toutes()) {
      if (affectation.statut === 'active') candidats.add(affectation.athleteId);
    }
    for (const preference of await d.preferencesRappels.actives()) candidats.add(preference.usagerId);
    const dernieres: { id: string; calcul: number }[] = [];
    for (const id of candidats) {
      const syntheses = await d.synthesesHebdo.deUsager(id);
      const calcul = Math.max(0, ...syntheses.map((synthese) => Date.parse(synthese.calculeLe)));
      if (calcul <= seuil) dernieres.push({ id, calcul });
    }
    return dernieres
      .sort((a, b) => a.calcul - b.calcul || a.id.localeCompare(b.id))
      .slice(0, PILOTAGE_COMPTES_PAR_TOUR)
      .map((compte) => compte.id);
  });
  for (const id of dus) {
    await stockage.transaction((d) => actualiserCompte(d, id, aujourdhui, maintenant));
  }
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
  if (!Number.isInteger(delaiJours) || delaiJours < DELAI_MIN || delaiJours > DELAI_MAX) {
    throw new ErreurMetier('Le délai du rappel doit être un nombre de jours entre 1 et 14.');
  }
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.parId(usagerId))) throw new ErreurMetier('Compte introuvable.');
    await d.preferencesRappels.enregistrer({ usagerId, actif, delaiJours, misAJourLe: maintenant });
  });
}

export async function marquerRappelLu(usagerId: string, rappelId: string, options?: OptionsStockage): Promise<void> {
  const luLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const rappel = (await d.rappelsEnvoyes.deUsager(usagerId)).find((candidat) => candidat.id === rappelId);
    if (!rappel) throw new ErreurMetier('Ce rappel est introuvable.');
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
    for (const affectation of await d.affectations.deCoach(coachId)) {
      if (affectation.statut !== 'active') continue;
      const alertes = await d.alertesSuivi.deAthlete(affectation.athleteId);
      parAffectation.set(
        affectation.id,
        alertes.filter((alerte) => alerteOuverte(alerte.statut)),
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
