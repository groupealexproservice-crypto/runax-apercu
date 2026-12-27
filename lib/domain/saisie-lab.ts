/**
 * Saisie du laboratoire de performance : dates, distances et temps lus dans un formulaire.
 * Rien n’est inventé : une valeur illisible est refusée.
 */

import { DISTANCE_MAX_KM } from '@/lib/domain/sorties';
import { parseTemps } from '@/lib/domain/temps';
import { estDateIso } from '@/lib/domain/validation';
import { DISTANCES_RACE } from '@/lib/performance-lab/race';

export const DISTANCES_COURSE_LAB = [DISTANCES_RACE.dixKm, DISTANCES_RACE.semi, DISTANCES_RACE.marathon] as const;

export function lireDateLab(saisie: string): string | null {
  const propre = saisie.trim();
  return estDateIso(propre) ? propre : null;
}

/** Kilomètres saisis (« 10 », « 10,5 ») convertis en mètres. Null hors de 1 m à 300 km, bornes du journal. */
export function lireKmLab(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  if (!/^\d+(\.\d+)?$/.test(texte)) return null;
  const km = Number(texte);
  const metres = Math.round(km * 1000);
  return metres >= 1 && km <= DISTANCE_MAX_KM ? metres : null;
}

export function lireTempsLab(saisie: string): number | null {
  const secondes = parseTemps(saisie);
  if (secondes === null || secondes <= 0) return null;
  return Math.round(secondes);
}

export function distanceCourseLab(saisie: string): number | null {
  const metres = Number(saisie);
  return DISTANCES_COURSE_LAB.some((distance) => distance === metres) ? metres : null;
}
