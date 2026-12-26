/**
 * Charge interne des moteurs d’intelligence.
 * Si chaque séance notée a une durée, la charge de Foster s’applique : RPE × minutes.
 * Sinon, la somme des RPE sert de repli. Une séance sans RPE n’est jamais un zéro.
 */

import { chargeSeance } from '@/lib/domain/charge';
import { rpeValide } from './filtres';

export interface SeanceChargeInterne {
  rpe: number | null;
  dureeS?: number;
}

export function chargeFenetre(seances: readonly SeanceChargeInterne[]): number | null {
  const notees = seances.filter((s) => rpeValide(s.rpe));
  if (notees.length === 0) return null;
  const toutesDurees = notees.every((s) => s.dureeS !== undefined && Number.isFinite(s.dureeS) && s.dureeS > 0);
  if (toutesDurees) {
    return notees.reduce((total, s) => total + (chargeSeance(s.rpe, s.dureeS ?? 0) ?? 0), 0);
  }
  return notees.reduce((total, s) => total + (s.rpe ?? 0), 0);
}

/**
 * Rapport charge aiguë / charge chronique, lecture de type Banister simplifiée.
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
