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

/** Au-delà, une page restée ouverte ne raconte plus un enregistrement en direct. */
export const DELAI_SUIVI_MS = 48 * 60 * 60 * 1000;
/** L'horloge d'un téléphone et celle du serveur ne sont pas à la même seconde. */
const ECART_HORLOGES_MS = 5 * 60 * 1000;
/** Le formulaire écrit la distance au centième de kilomètre. */
const ARRONDI_DISTANCE_M = 10;

/**
 * Une sortie finie sur la page de suivi est « enregistrée en direct » si sa distance est celle que la page a mesurée, et si
 * son heure est possible. Une distance changée ou jamais mesurée est écrite à la main, et se dit comme telle : un
 * challenge peut n'accepter que les premières.
 */
export function origineDuSuivi({
  debutLe,
  dureeS,
  distanceM,
  distanceMesureeM,
  maintenant,
}: {
  debutLe: string | null;
  dureeS: number;
  distanceM: number;
  distanceMesureeM: number | null;
  maintenant: Date;
}): 'direct' | 'saisie' {
  if (debutLe === null || distanceMesureeM === null) return 'saisie';
  if (Math.abs(distanceM - distanceMesureeM) > ARRONDI_DISTANCE_M) return 'saisie';
  const debut = Date.parse(debutLe);
  const possible =
    debut >= maintenant.getTime() - DELAI_SUIVI_MS && debut + dureeS * 1000 <= maintenant.getTime() + ECART_HORLOGES_MS;
  return possible ? 'direct' : 'saisie';
}
