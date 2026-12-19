/**
 * Suivi en direct : distance et allure calculées dans le navigateur.
 * Les points bruts ne sont envoyés qu'à l'enregistrement, et le serveur les rogne avant d'écrire un dessin.
 */

import { distanceHaversineM } from './traces';

export interface PointSuivi {
  lat: number;
  lon: number;
  t: number;
}

export const POINTS_SUIVI_MAX = 2000;
/** Un saut au-delà de 100 km/h n'entre pas dans la distance. */
const VITESSE_MAX_M_S = 100 / 3.6;

export function distanceSuiviM(points: readonly PointSuivi[]): number {
  let metres = 0;
  for (let i = 1; i < points.length; i += 1) {
    const avant = points[i - 1];
    const apres = points[i];
    if (!avant || !apres) continue;
    const segment = distanceHaversineM(avant, apres);
    const dureeS = Math.max(0, (apres.t - avant.t) / 1000);
    if (dureeS > 0 && segment / dureeS > VITESSE_MAX_M_S) continue;
    metres += segment;
  }
  return Math.round(metres);
}

export function allureSuivi(distanceM: number, dureeS: number): string {
  if (distanceM < 100 || dureeS <= 0) return '—';
  const secondesParKm = dureeS / (distanceM / 1000);
  const minutes = Math.floor(secondesParKm / 60);
  const secondes = Math.round(secondesParKm % 60);
  const ajuste = secondes === 60 ? { minutes: minutes + 1, secondes: 0 } : { minutes, secondes };
  return `${ajuste.minutes}:${String(ajuste.secondes).padStart(2, '0')} /km`;
}

/**
 * Retire les points dont l’heure ne progresse pas, et ceux qui impliquent plus de 100 km/h.
 * Le serveur refuse toute la trace si un seul de ces sauts reste.
 */
export function pointsSuiviEnvoyables(points: readonly PointSuivi[]): PointSuivi[] {
  const gardes: PointSuivi[] = [];
  for (const point of points) {
    const precedent = gardes.at(-1);
    if (!precedent) {
      gardes.push({ ...point });
      continue;
    }
    if (point.t <= precedent.t) continue;
    const secondes = (point.t - precedent.t) / 1000;
    const metres = distanceHaversineM(precedent, point);
    if (secondes <= 0 || metres / secondes > VITESSE_MAX_M_S) continue;
    gardes.push({ ...point });
  }
  return gardes;
}

/** Garde au plus POINTS_SUIVI_MAX points, en conservant le départ et l'arrivée. */
export function reduirePointsSuivi(points: readonly PointSuivi[]): PointSuivi[] {
  if (points.length <= POINTS_SUIVI_MAX) return points.map((point) => ({ ...point }));
  const reduits: PointSuivi[] = [];
  const dernier = points.length - 1;
  for (let i = 0; i < POINTS_SUIVI_MAX; i += 1) {
    const index = Math.round((i * dernier) / (POINTS_SUIVI_MAX - 1));
    const point = points[index];
    if (point) reduits.push({ ...point });
  }
  return reduits;
}
