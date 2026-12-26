/**
 * Filtres communs des moteurs. Strava est exclu avant tout calcul.
 * Un doublon, une autre activité ou une date hors journal ne compte pas.
 */

import { estDateIso } from './dates';

export interface SeanceFiltrable {
  date: string;
  distanceM: number;
  dureeS?: number;
  rpe?: number | null;
  doublonDe: string | null;
  sport?: string;
  origine?: string;
}

export function estOrigineStrava(origine: string | undefined): boolean {
  return origine === 'strava';
}

export function compterStrava(sorties: readonly { origine?: string }[]): number {
  return sorties.filter((s) => estOrigineStrava(s.origine)).length;
}

export function distanceValide(distanceM: number): boolean {
  return Number.isFinite(distanceM) && distanceM > 0;
}

export function dureeValide(dureeS: number | undefined): boolean {
  return dureeS === undefined || (Number.isFinite(dureeS) && dureeS > 0);
}

export function rpeValide(rpe: number | null | undefined): rpe is number {
  return rpe !== null && rpe !== undefined && Number.isFinite(rpe) && rpe >= 1 && rpe <= 10;
}

export function seanceAutorisee(seance: SeanceFiltrable, aujourdhui: string): boolean {
  if (estOrigineStrava(seance.origine)) return false;
  if (seance.doublonDe !== null) return false;
  if (seance.sport !== undefined && seance.sport !== 'course') return false;
  if (!estDateIso(seance.date) || !estDateIso(aujourdhui) || seance.date > aujourdhui) return false;
  if (!distanceValide(seance.distanceM)) return false;
  if (!dureeValide(seance.dureeS)) return false;
  return true;
}

export function seancesAutorisees<T extends SeanceFiltrable>(seances: readonly T[], aujourdhui: string): T[] {
  return seances.filter((s) => seanceAutorisee(s, aujourdhui));
}

export function trierParDatePuisDistance<T extends { date: string; distanceM: number }>(seances: readonly T[]): T[] {
  return [...seances].sort((a, b) => a.date.localeCompare(b.date) || a.distanceM - b.distanceM);
}
