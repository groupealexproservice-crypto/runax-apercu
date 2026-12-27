/**
 * Charge interne des moteurs d’intelligence.
 * Méthode unique : Foster, RPE × minutes, arrondi. Une durée ou un RPE manquant
 * rend la séance inconnue. Jamais de somme de RPE, jamais de `?? 0`.
 * La valeur comparable n’existe que dans l’état `complete`.
 */

import { chargeCumulee } from '@/lib/domain/charge';
import type { EtatLecture } from '@/lib/science/contrat';

export interface SeanceChargeInterne {
  rpe: number | null;
  dureeS?: number;
}

export interface LectureChargeInterne {
  /** Somme Foster des séances mesurées. `null` si aucune n’est calculable. */
  valeur: number | null;
  etat: EtatLecture;
  /** Valeur utilisable pour une comparaison. `null` dès que l’état n’est pas `complete`. */
  comparable: number | null;
  connues: number;
  inconnues: number;
}

/** Lecture à quatre états. Une séance de 30 min à RPE 5 produit 150, jamais 5. */
export function lireChargeFenetre(seances: readonly SeanceChargeInterne[]): LectureChargeInterne {
  const lecture = chargeCumulee(seances);
  return {
    valeur: lecture.valeur,
    etat: lecture.etat,
    comparable: lecture.etat === 'complete' ? lecture.valeur : null,
    connues: lecture.connues,
    inconnues: lecture.inconnues,
  };
}

/**
 * Charge comparable de fenêtre. `null` si le journal est vide, indisponible ou partiel.
 * Les comparaisons (score, ACWR, adaptation, signaux) n’utilisent que cette valeur.
 */
export function chargeFenetre(seances: readonly SeanceChargeInterne[]): number | null {
  return lireChargeFenetre(seances).comparable;
}

/**
 * Rapport charge aiguë / charge chronique, 7 et 28 jours couplés (Gabbett 2016, discuté depuis).
 * Aiguë : 7 jours. Chronique : moyenne hebdomadaire des 28 jours.
 * Ce rapport n’est pas un prédicteur fiable de blessure.
 */
export function rapportChargeAigueChronique(
  charge7: number | null,
  charge28: number | null,
  joursJournal: number,
): number | null {
  if (joursJournal < 28 || charge7 === null || charge28 === null || charge28 <= 0) return null;
  const chronique = charge28 / 4;
  if (chronique <= 0) return null;
  return charge7 / chronique;
}

/** Monotonie de Foster : moyenne / écart-type des 7 charges quotidiennes. */
export function monotonieFoster(chargesQuotidiennes: readonly number[]): number | null {
  if (chargesQuotidiennes.length !== 7) return null;
  const joursNotes = chargesQuotidiennes.filter((c) => c > 0).length;
  if (joursNotes < 3) return null;
  const moyenne = chargesQuotidiennes.reduce((t, c) => t + c, 0) / 7;
  const variance = chargesQuotidiennes.reduce((t, c) => t + (c - moyenne) ** 2, 0) / 7;
  const ecart = Math.sqrt(variance);
  if (ecart === 0) return null;
  return moyenne / ecart;
}
