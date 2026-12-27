/**
 * Charge d'entraînement à partir de l'effort ressenti (RPE, 1 à 10) et de la durée.
 * La charge d'une séance est RPE × minutes. Les alertes comparent les 7 derniers jours aux 7 précédents.
 */

import { uneFois, type SortieComptee } from './comptage';
import { formaterEntier } from './formats';
import { ajouterJoursIso } from './validation';

export const RPE_MIN = 1;
export const RPE_MAX = 10;
export const RPE_ELEVE = 8;
export const SEANCES_RPE_ELEVE = 2;
/** Hausse qui déclenche une alerte quand la semaine précédente a déjà une charge. */
export const HAUSSE_CHARGE = 1.3;

export interface SeanceCharge extends SortieComptee {
  date: string;
  rpe: number | null;
  dureeS: number;
}

export interface AlerteFatigue {
  code: 'rpe-eleve' | 'charge-hausse';
  message: string;
  /** Nombres cités par le message, pour le dire dans la langue de la page. */
  valeurs: { seances?: number; rpe?: number; recente?: number; precedente?: number };
}

function rpeValide(rpe: number | null): rpe is number {
  return rpe !== null && Number.isFinite(rpe) && rpe >= RPE_MIN && rpe <= RPE_MAX;
}

/** Le seuil peut varier selon le signal, les bornes du journal restent communes. */
export function rpeEleve(rpe: number | null, seuil = RPE_ELEVE): boolean {
  return rpeValide(rpe) && rpe >= seuil;
}

/** Charge de séance, en points. Null sans RPE ou durée valide. */
export function chargeSeance(rpe: number | null, dureeS: number): number | null {
  if (!rpeValide(rpe) || !Number.isFinite(dureeS) || dureeS <= 0) {
    return null;
  }
  return Math.round((rpe * dureeS) / 60);
}

export interface ChargeCumulee {
  /** Somme des séances mesurables ; null si aucune, y compris un journal vide. */
  valeur: number | null;
  etat: 'complete' | 'partielle' | 'indisponible' | 'vide';
  connues: number;
  inconnues: number;
}

/** Distingue charge complète, partielle, indisponible et vide. Une durée absente n’est jamais un RPE seul. */
export function chargeCumulee(seances: readonly { rpe: number | null; dureeS?: number }[]): ChargeCumulee {
  let somme = 0;
  let connues = 0;
  for (const seance of seances) {
    const charge = seance.dureeS === undefined ? null : chargeSeance(seance.rpe, seance.dureeS);
    if (charge === null) continue;
    somme += charge;
    connues += 1;
  }
  const inconnues = seances.length - connues;
  return {
    valeur: connues === 0 ? null : somme,
    etat: seances.length === 0 ? 'vide' : inconnues === 0 ? 'complete' : connues === 0 ? 'indisponible' : 'partielle',
    connues,
    inconnues,
  };
}

/** Une mesure partielle n’entre jamais dans une comparaison entre périodes. */
export function chargeComparable(seances: readonly { rpe: number | null; dureeS?: number }[]): number | null {
  const charge = chargeCumulee(seances);
  return charge.etat === 'complete' ? charge.valeur : null;
}

function dansFenetre(date: string, debutExclus: string, finIncluse: string): boolean {
  return date > debutExclus && date <= finIncluse;
}

/**
 * Alertes de surcharge ou de fatigue sur les séances datées. `aujourdhui` est fourni par l'appelant.
 * Aucune donnée de santé (fréquence cardiaque, position) n'entre dans le calcul.
 */
export function alertesFatigue(seances: readonly SeanceCharge[], aujourdhui: string): AlerteFatigue[] {
  const veille = ajouterJoursIso(aujourdhui, -7);
  const quinzaine = ajouterJoursIso(aujourdhui, -14);
  const comptees = uneFois(seances);
  const recentes = comptees.filter((s) => dansFenetre(s.date, veille, aujourdhui));
  const precedentes = comptees.filter((s) => dansFenetre(s.date, quinzaine, veille));
  const alertes: AlerteFatigue[] = [];
  const elevees = recentes.filter((s) => rpeEleve(s.rpe)).length;
  if (elevees >= SEANCES_RPE_ELEVE) {
    alertes.push({
      code: 'rpe-eleve',
      message: `${elevees} séances à effort ressenti ${RPE_ELEVE} ou plus sur 7 jours.`,
      valeurs: { seances: elevees, rpe: RPE_ELEVE },
    });
  }
  const chargeRecente = chargeComparable(recentes);
  const chargePrecedente = chargeComparable(precedentes);
  const seancesNoteesAvant = precedentes.filter((s) => s.rpe !== null).length;
  if (
    seancesNoteesAvant >= 2 &&
    chargeRecente !== null &&
    chargePrecedente !== null &&
    chargePrecedente > 0 &&
    chargeRecente > chargePrecedente * HAUSSE_CHARGE
  ) {
    alertes.push({
      code: 'charge-hausse',
      message: `Charge des 7 derniers jours (${formaterEntier(chargeRecente)}) au-dessus de la semaine précédente (${formaterEntier(chargePrecedente)}).`,
      valeurs: { recente: chargeRecente, precedente: chargePrecedente },
    });
  }
  return alertes;
}
