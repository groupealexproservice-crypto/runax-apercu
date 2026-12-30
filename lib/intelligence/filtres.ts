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
  deniveleM?: number | null;
  terrain?: string | null;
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
  return true;
}

const nombre = (valeur: number | null | undefined) =>
  valeur !== null && valeur !== undefined && Number.isFinite(valeur) ? valeur : 0;

/**
 * Rang qui ne dépend que des séances, jamais de leur place dans le journal. À égalité de date, de distance et de durée, la
 * plus dénivelée passe devant : si l’estimation retient celle-là, elle le dit et sa confiance baisse ; l’autre le tairait.
 * Ensuite, un terrain noté passe devant un terrain inconnu.
 */
function rangStable(a: SeanceFiltrable, b: SeanceFiltrable): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const mesures =
    a.distanceM - b.distanceM || nombre(a.dureeS) - nombre(b.dureeS) || nombre(b.deniveleM) - nombre(a.deniveleM);
  if (mesures !== 0) return mesures;
  const [terrainA, terrainB] = [a.terrain ?? '', b.terrain ?? ''];
  return terrainA === terrainB ? 0 : terrainA < terrainB ? 1 : -1;
}

/** Les courses que les moteurs peuvent lire, dans un ordre qui ne dépend pas de celui du journal. */
export function seancesAutorisees<T extends SeanceFiltrable>(seances: readonly T[], aujourdhui: string): T[] {
  return seances.filter((s) => seanceAutorisee(s, aujourdhui)).sort(rangStable);
}

export function trierParDatePuisDistance<T extends { date: string; distanceM: number }>(seances: readonly T[]): T[] {
  return [...seances].sort((a, b) => a.date.localeCompare(b.date) || a.distanceM - b.distanceM);
}
