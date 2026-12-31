/**
 * Saisie du laboratoire de performance : dates, distances et temps lus dans un formulaire.
 * Rien n’est inventé : une valeur illisible est refusée.
 */

import { DISCIPLINES, OBJECTIF_MAX } from '@/lib/domain/onboarding';
import { parseTemps } from '@/lib/domain/temps';
import { estDateIso } from '@/lib/domain/validation';
import { DISTANCES_RACE } from '@/lib/performance-lab/race';

export const DISTANCES_COURSE_LAB = [DISTANCES_RACE.dixKm, DISTANCES_RACE.semi, DISTANCES_RACE.marathon] as const;

export function lireDateLab(saisie: string): string | null {
  const propre = saisie.trim();
  return estDateIso(propre) ? propre : null;
}

/** Kilomètres saisis (« 10 », « 10,5 ») convertis en mètres. Null si la valeur n’est pas un nombre positif. */
export function lireKmLab(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  if (!/^\d+(\.\d+)?$/.test(texte)) return null;
  const km = Number(texte);
  if (!Number.isFinite(km) || km <= 0) return null;
  return Math.round(km * 1000);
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

/** Discipline du laboratoire : vide, ou l’une des disciplines déjà connues. */
export function lireDisciplineLab(saisie: string): string | null | undefined {
  const propre = saisie.trim();
  if (propre === '') return null;
  return DISCIPLINES.some((discipline) => discipline.id === propre) ? propre : undefined;
}

/** Objectif libre du laboratoire. Vide : aucun objectif. Trop long : refusé. */
export function lireObjectifLab(saisie: string): string | null | undefined {
  const propre = saisie.trim();
  if (propre === '') return null;
  if (propre.length > OBJECTIF_MAX) return undefined;
  return propre;
}
