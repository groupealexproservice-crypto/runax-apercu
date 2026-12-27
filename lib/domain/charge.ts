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

/** Charge de séance, en points. Null sans RPE. */
export function chargeSeance(rpe: number | null, dureeS: number): number | null {
  if (rpe === null || rpe < RPE_MIN || rpe > RPE_MAX || dureeS <= 0) return null;
  return Math.round((rpe * dureeS) / 60);
}

function dansFenetre(date: string, debutExclus: string, finIncluse: string): boolean {
  return date > debutExclus && date <= finIncluse;
}

function somme(seances: SeanceCharge[]): number | null {
  if (seances.length === 0) return 0;
  let total = 0;
  for (const seance of seances) {
    const charge = chargeSeance(seance.rpe, seance.dureeS);
    if (charge === null) return null;
    total += charge;
  }
  return total;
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
  const elevees = recentes.filter((s) => s.rpe !== null && s.rpe >= RPE_ELEVE).length;
  if (elevees >= SEANCES_RPE_ELEVE) {
    alertes.push({
      code: 'rpe-eleve',
      message: `${elevees} séances à effort ressenti ${RPE_ELEVE} ou plus sur 7 jours.`,
      valeurs: { seances: elevees, rpe: RPE_ELEVE },
    });
  }
  const chargeRecente = somme(recentes);
  const chargePrecedente = somme(precedentes);
  const seancesNoteesAvant = precedentes.filter((s) => s.rpe !== null).length;
  if (
    chargeRecente !== null &&
    chargePrecedente !== null &&
    seancesNoteesAvant >= 2 &&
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
