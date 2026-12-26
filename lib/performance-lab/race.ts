/**
 * Race Lab : distance, date, objectif, temps de passage calculés, comparaison au résultat saisi.
 * Distingue objectif, mesure et estimation. Aucun temps n'est promis.
 */

import { DISTANCES_RECORD } from '@/lib/domain/records';
import { passages, type Passage } from '@/lib/domain/temps';

export const DISTANCES_RACE = {
  dixKm: 10_000,
  semi: 21_097.5,
  marathon: 42_195,
} as const;

export type NatureTemps = 'objectif' | 'mesure' | 'estimation';

export interface CourseLab {
  date: string;
  distanceM: number;
  objectifS: number | null;
  resultatS: number | null;
}

export interface PassageCalcule extends Passage {
  nature: 'estimation';
}

/** Arrondi final à la seconde, comme le reste du journal. */
export function arrondirSecondes(secondes: number): number {
  return Math.round(secondes);
}

export function distanceStandard(distanceM: number): boolean {
  return DISTANCES_RECORD.some((d) => d.metres === distanceM);
}

/**
 * Temps de passage à allure constante pour l'objectif. Ce sont des estimations, pas des mesures.
 * Null sans objectif ou sans distance positive.
 */
export function passagesObjectif(distanceM: number, objectifS: number | null): PassageCalcule[] | null {
  if (objectifS === null || distanceM <= 0 || objectifS <= 0) return null;
  const allure = objectifS / (distanceM / 1000);
  return passages(allure, distanceM / 1000).map((p) => ({
    km: p.km,
    tempsCumule: arrondirSecondes(p.tempsCumule),
    nature: 'estimation' as const,
  }));
}

export interface ComparaisonCourse {
  objectifS: number | null;
  resultatS: number | null;
  deltaS: number | null;
  natureResultat: NatureTemps | null;
}

export function comparerResultat(course: CourseLab): ComparaisonCourse {
  const resultatS = course.resultatS;
  const objectifS = course.objectifS;
  return {
    objectifS,
    resultatS,
    deltaS: objectifS !== null && resultatS !== null ? resultatS - objectifS : null,
    natureResultat: resultatS === null ? null : 'mesure',
  };
}
