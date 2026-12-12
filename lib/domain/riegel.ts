/**
 * Prédiction de Riegel : T2 = T1 × (D2 / D1)^1,06.
 * Le résultat est une ESTIMATION, jamais une promesse : il suppose une forme et des conditions comparables.
 */

export const EXPOSANT_RIEGEL = 1.06;

export interface DistanceCalcul {
  id: string;
  label: string;
  km: number;
}

export const DISTANCES_CALCUL: readonly DistanceCalcul[] = [
  { id: '400m', label: '400 m', km: 0.4 },
  { id: '1km', label: '1 km', km: 1 },
  { id: '1500m', label: '1 500 m', km: 1.5 },
  { id: '3000m', label: '3 000 m', km: 3 },
  { id: '5km', label: '5 km', km: 5 },
  { id: '10km', label: '10 km', km: 10 },
  { id: 'semi', label: 'Semi-marathon', km: 21.0975 },
  { id: 'marathon', label: 'Marathon', km: 42.195 },
];

/** Temps estimé (s) sur une distance cible, à partir d'un temps réalisé (s) sur une distance source (km). */
export function predireRiegel(tempsSourceSec: number, distanceSourceKm: number, distanceCibleKm: number): number {
  if (tempsSourceSec <= 0 || distanceSourceKm <= 0 || distanceCibleKm <= 0) {
    throw new RangeError('Temps et distances doivent être strictement positifs.');
  }
  return tempsSourceSec * Math.pow(distanceCibleKm / distanceSourceKm, EXPOSANT_RIEGEL);
}
