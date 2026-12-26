/**
 * Charge interne des moteurs d’intelligence.
 * Méthode unique : Foster, RPE × minutes, arrondi. Une durée ou un RPE manquant
 * rend la séance inconnue. Jamais de somme de RPE, jamais de `?? 0`.
 * La valeur comparable n’existe que dans l’état `complete`.
 */

import { chargeSeance } from '@/lib/domain/charge';
import type { EtatLecture } from '@/lib/science/contrat';
import { rpeValide } from './filtres';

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

function chargeMesuree(seance: SeanceChargeInterne): number | null {
  if (!rpeValide(seance.rpe)) return null;
  if (seance.dureeS === undefined || !Number.isFinite(seance.dureeS) || seance.dureeS <= 0) return null;
  return chargeSeance(seance.rpe, seance.dureeS);
}

/** Lecture à quatre états. Une séance de 30 min à RPE 5 produit 150, jamais 5. */
export function lireChargeFenetre(seances: readonly SeanceChargeInterne[]): LectureChargeInterne {
  if (seances.length === 0) {
    return { valeur: null, etat: 'vide', comparable: null, connues: 0, inconnues: 0 };
  }
  let somme = 0;
  let connues = 0;
  for (const seance of seances) {
    const charge = chargeMesuree(seance);
    if (charge === null) continue;
    somme += charge;
    connues += 1;
  }
  const inconnues = seances.length - connues;
  if (connues === 0) {
    return { valeur: null, etat: 'indisponible', comparable: null, connues, inconnues };
  }
  if (inconnues > 0) {
    return { valeur: somme, etat: 'partielle', comparable: null, connues, inconnues };
  }
  return { valeur: somme, etat: 'complete', comparable: somme, connues, inconnues };
}

/**
 * Charge comparable de fenêtre. `null` si le journal est vide, indisponible ou partiel.
 * Les comparaisons (score, ACWR, adaptation, signaux) n’utilisent que cette valeur.
 */
export function chargeFenetre(seances: readonly SeanceChargeInterne[]): number | null {
  return lireChargeFenetre(seances).comparable;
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
