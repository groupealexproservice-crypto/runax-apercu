/**
 * Poste de pilotage. Les chiffres viennent des séances notées.
 * Une décision de coach change le statut de l'alerte et peut écrire dans le fil. Elle ne change aucun programme.
 */

import { randomUUID } from 'node:crypto';
import { validerMessage } from '@/lib/domain/messages-coach';
import {
  alerteOuverte,
  decisionCoach,
  signauxDeSuivi,
  statutInitial,
  syntheseHebdo,
  type DecisionCoach,
  type SeancePilotage,
} from '@/lib/domain/pilotage';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { AlerteSuiviStockee, PreferenceRappelStockee, RappelEnvoyeStocke, SortieStockee } from './modele';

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
  for (const signal of signauxDeSuivi(pourAlerte, aujourdhui, publie)) {
    const ouverte = deja.find((alerte) => alerte.code === signal.code && alerteOuverte(alerte.statut));
    if (ouverte) {
      if ((signal.immediat || actif) && ouverte.statut === 'detectee') await d.alertesSuivi.promouvoir(ouverte.id);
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
      statut: statutInitial(signal.immediat, actif),
      fenetreFin: aujourdhui,
      detail: signal.detail,
      detecteeLe: maintenant,
      decideeLe: null,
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

/** Un tour pour chaque compte. Appelé par la tâche planifiée. */
export async function actualiserPilotage(options: OptionsStockage = {}): Promise<void> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  const aujourdhui = dateDuJour(instant);
  const maintenant = instant.toISOString();
  const ids = await stockage.lire((d) => d.usagers.identifiants());
  for (const id of ids) {
    await stockage.transaction((d) => actualiserCompte(d, id, aujourdhui, maintenant));
  }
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
 * Décision du coach. Le programme publié n'est pas lu pour être modifié.
 * Valider ou ajuster écrit un message dans le fil. Ignorer n'écrit rien.
 */
export async function deciderAlerte(
  coachId: string,
  alerteId: string,
  decision: DecisionCoach,
  note: string,
  options?: OptionsStockage,
): Promise<void> {
  const texte = decision === 'ignoree' ? '' : decision === 'ajustee_envoyee' ? note.trim() : '';
  if (decision === 'ajustee_envoyee') {
    const validation = validerMessage(texte);
    if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Note refusée.');
  }
  const decideeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const alerte = await d.alertesSuivi.de(alerteId);
    if (!alerte) throw new ErreurMetier('Alerte introuvable.');
    if (!(await d.usagers.verrouiller(alerte.athleteId))) throw new ErreurMetier('Alerte introuvable.');
    const courante = await d.alertesSuivi.de(alerteId);
    if (!courante) throw new ErreurMetier('Alerte introuvable.');
    const affectation = (await d.affectations.deAthlete(courante.athleteId)).find(
      (candidat) => candidat.coachId === coachId && candidat.statut === 'active',
    );
    if (!affectation) throw new ErreurMetier('Ce suivi ne vous est pas ouvert.');
    if (!alerteOuverte(courante.statut)) throw new ErreurMetier('Cette alerte est déjà décidée.');
    if (!(await d.alertesSuivi.decider(alerteId, decision, decideeLe))) {
      throw new ErreurMetier('Cette alerte est déjà décidée.');
    }
    if (decision === 'ignoree') return;
    const validation = validerMessage(
      decision === 'validee_envoyee'
        ? `${courante.detail} Le coach confirme l’alerte. Le programme n’est pas modifié.`
        : texte,
    );
    if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Message refusé.');
    await d.messagesCoach.inserer({
      id: randomUUID(),
      athleteId: courante.athleteId,
      coachId,
      auteurId: coachId,
      texte: validation.valeur,
      creeLe: decideeLe,
    });
  });
}

export function lireDecision(valeur: string): DecisionCoach {
  const decision = decisionCoach(valeur);
  if (!decision) throw new ErreurMetier('Décision inconnue.');
  return decision;
}
