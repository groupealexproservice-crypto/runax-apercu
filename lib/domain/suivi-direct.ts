/**
 * Suivi en direct : distance et allure calculées dans le navigateur. Les positions n'en sortent pas : à
 * l'enregistrement, seul un dessin sans coordonnées accompagne la sortie (trace-stockee.ts).
 */

import { VITESSE_MAX_KMH, distanceHaversineM } from './traces';

export interface PointSuivi {
  lat: number;
  lon: number;
  t: number;
  /** Premier point après une pause : le trajet fait pendant la pause n'est ni compté ni dessiné. */
  debutSegment?: boolean | undefined;
}

/** Un saut au-delà de cette vitesse n'entre pas dans la distance. */
const VITESSE_MAX_M_S = VITESSE_MAX_KMH / 3.6;

/** Distance mesurée minimale pour proposer une distance et une allure : en deçà, la précision du GPS domine. */
export const DISTANCE_MIN_SUIVI_M = 100;

export function distanceSuiviM(points: readonly PointSuivi[]): number {
  let metres = 0;
  for (let i = 1; i < points.length; i += 1) {
    const avant = points[i - 1];
    const apres = points[i];
    if (!avant || !apres || apres.debutSegment) continue;
    const segment = distanceHaversineM(avant, apres);
    const dureeS = Math.max(0, (apres.t - avant.t) / 1000);
    if (dureeS > 0 && segment / dureeS > VITESSE_MAX_M_S) continue;
    metres += segment;
  }
  return Math.round(metres);
}

export function allureSuivi(distanceM: number, dureeS: number): string {
  if (distanceM < DISTANCE_MIN_SUIVI_M || dureeS <= 0) return '—';
  const secondesParKm = dureeS / (distanceM / 1000);
  const minutes = Math.floor(secondesParKm / 60);
  const secondes = Math.round(secondesParKm % 60);
  const ajuste = secondes === 60 ? { minutes: minutes + 1, secondes: 0 } : { minutes, secondes };
  return `${ajuste.minutes}:${String(ajuste.secondes).padStart(2, '0')} /km`;
}

/**
 * Retire les points dont l'heure ne progresse pas, et ceux qui impliquent plus de 100 km/h. Le début d'un tronçon passe
 * au point gardé suivant quand son propre point est retiré ; la vitesse depuis l'avant-pause n'est pas contrôlée.
 */
export function pointsUtilisables(points: readonly PointSuivi[]): PointSuivi[] {
  const gardes: PointSuivi[] = [];
  let debutSegment = false;
  for (const point of points) {
    debutSegment ||= point.debutSegment === true;
    const precedent = gardes.at(-1);
    if (precedent) {
      if (point.t <= precedent.t) continue;
      const secondes = (point.t - precedent.t) / 1000;
      if (!debutSegment && distanceHaversineM(precedent, point) / secondes > VITESSE_MAX_M_S) continue;
    }
    gardes.push({ lat: point.lat, lon: point.lon, t: point.t, ...(debutSegment ? { debutSegment } : {}) });
    debutSegment = false;
  }
  return gardes;
}
