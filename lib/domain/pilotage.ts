/**
 * Poste de pilotage, phase 1 : uniquement des sommes sur les séances notées.
 * Aucune séance manquante n'est inventée. Aucun programme n'est modifié ici.
 */

import { alertesFatigue, chargeSeance, type SeanceCharge } from './charge';
import { ajouterJoursIso } from './validation';

export const SEANCES_RPE_MIN = 2;
export const RPE_JOUR_ELEVE = 7;
export const JOURS_RPE_CONSECUTIFS = 3;
export const MOTS_ESCALADE = ['douleur', 'blessure', 'tendinite', 'epuise'] as const;

export const CODES_ALERTE = [
  'charge-hausse',
  'rpe-eleve',
  'rpe-consecutif',
  'silence',
  'mots-cles',
  'fatigue-elevee',
  'sommeil-bas',
  'surcharge-combinee',
  'fatigue-persistante',
] as const;
export type CodeAlerte = (typeof CODES_ALERTE)[number];

export const STATUTS_ALERTE = [
  'detectee',
  'a_valider_coach',
  'validee_envoyee',
  'ajustee_envoyee',
  'ignoree',
  'validee',
  'ajustee',
] as const;
export type StatutAlerte = (typeof STATUTS_ALERTE)[number];

export const STATUTS_ALERTE_OUVERTS: readonly StatutAlerte[] = ['detectee', 'a_valider_coach'];
export const DECISIONS_COACH = ['validee_envoyee', 'ajustee_envoyee', 'ignoree', 'validee', 'ajustee'] as const;
export type DecisionCoach = (typeof DECISIONS_COACH)[number];

export interface SeancePilotage extends SeanceCharge {
  ressenti: string;
  notes: string;
}

export interface SyntheseHebdo {
  fin: string;
  seancesRpe: number;
  charge: number;
  suffisant: boolean;
}

export interface SignalPilotage {
  code: CodeAlerte;
  detail: string;
  /** Les mots de douleur passent tout de suite devant le coach. */
  immediat: boolean;
}

function plier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function dansFenetre(date: string, aujourdhui: string): boolean {
  return date > ajouterJoursIso(aujourdhui, -7) && date <= aujourdhui;
}

/** Synthèse des 7 derniers jours. Moins de deux efforts notés : rien n'est estimé. */
export function syntheseHebdo(seances: readonly SeancePilotage[], aujourdhui: string): SyntheseHebdo {
  const recentes = seances.filter((seance) => dansFenetre(seance.date, aujourdhui) && seance.rpe !== null);
  const charge = recentes.reduce((total, seance) => total + (chargeSeance(seance.rpe, seance.dureeS) ?? 0), 0);
  return {
    fin: aujourdhui,
    seancesRpe: recentes.length,
    charge: recentes.length >= SEANCES_RPE_MIN ? charge : 0,
    suffisant: recentes.length >= SEANCES_RPE_MIN,
  };
}

function joursConsecutifs(dates: readonly string[]): boolean {
  const uniques = [...new Set(dates)].sort();
  let suite = 1;
  for (let index = 1; index < uniques.length; index += 1) {
    const precedent = uniques[index - 1];
    const courant = uniques[index];
    if (!precedent || !courant) continue;
    suite = ajouterJoursIso(precedent, 1) === courant ? suite + 1 : 1;
    if (suite >= JOURS_RPE_CONSECUTIFS) return true;
  }
  return false;
}

/**
 * Signaux à faire valider par un coach. `programmePublie` vient d'un programme réellement publié.
 * Les séances d'origine Strava ne sont pas passées ici : le coach ne les voit pas.
 */
export function signauxDeSuivi(
  seances: readonly SeancePilotage[],
  aujourdhui: string,
  programmePublie: boolean,
): SignalPilotage[] {
  const recentes = seances.filter((seance) => dansFenetre(seance.date, aujourdhui));
  // La hausse compare les 7 jours aux 7 précédents : alertesFatigue a besoin des deux fenêtres.
  const signaux: SignalPilotage[] = alertesFatigue(seances, aujourdhui).map((alerte) => ({
    code: alerte.code,
    detail: alerte.message,
    immediat: false,
  }));

  const joursEleves = recentes
    .filter((seance) => seance.rpe !== null && seance.rpe >= RPE_JOUR_ELEVE)
    .map((s) => s.date);
  if (joursConsecutifs(joursEleves)) {
    signaux.push({
      code: 'rpe-consecutif',
      detail: `${JOURS_RPE_CONSECUTIFS} jours de suite avec un effort ressenti ${RPE_JOUR_ELEVE} ou plus.`,
      immediat: false,
    });
  }

  if (programmePublie && recentes.length === 0) {
    signaux.push({
      code: 'silence',
      detail: 'Aucune séance sur 7 jours alors qu’un programme est publié.',
      immediat: false,
    });
  }

  const textes = recentes.map((seance) => plier(`${seance.ressenti} ${seance.notes}`));
  const trouves = MOTS_ESCALADE.filter((mot) => textes.some((texte) => texte.includes(mot)));
  if (trouves.length > 0) {
    signaux.push({
      code: 'mots-cles',
      detail: 'Le ressenti ou les notes citent une douleur, une blessure, une tendinite ou un épuisement.',
      immediat: true,
    });
  }

  return signaux;
}

/** Statut à l'écriture. Une douleur va tout de suite au coach. Les autres attendent qu'un suivi soit actif. */
export function statutInitial(immediat: boolean, coachActif: boolean): StatutAlerte {
  if (immediat || coachActif) return 'a_valider_coach';
  return 'detectee';
}

export function alerteOuverte(statut: StatutAlerte): boolean {
  return STATUTS_ALERTE_OUVERTS.includes(statut);
}

export function decisionCoach(valeur: string): DecisionCoach | null {
  return (DECISIONS_COACH as readonly string[]).includes(valeur) ? (valeur as DecisionCoach) : null;
}
