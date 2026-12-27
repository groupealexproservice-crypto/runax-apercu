/**
 * Prédiction de Riegel : T2 = T1 × (D2 / D1)^1,06.
 * Le résultat est une ESTIMATION, jamais une promesse : il suppose une forme et des conditions comparables.
 */

import type { Locale } from '@/lib/i18n/locales';
import { typographier } from '@/lib/i18n/typographie';

export const EXPOSANT_RIEGEL = 1.06;

export interface DistanceCalcul {
  id: string;
  label: string;
  /** Nom affiché sur une page anglaise. */
  labelEn: string;
  km: number;
}

export const DISTANCES_CALCUL: readonly DistanceCalcul[] = [
  { id: '400m', label: '400 m', labelEn: '400 m', km: 0.4 },
  { id: '1km', label: '1 km', labelEn: '1 km', km: 1 },
  { id: '1500m', label: '1 500 m', labelEn: '1,500 m', km: 1.5 },
  { id: '3000m', label: '3 000 m', labelEn: '3,000 m', km: 3 },
  { id: '5km', label: '5 km', labelEn: '5 km', km: 5 },
  { id: '10km', label: '10 km', labelEn: '10 km', km: 10 },
  { id: 'semi', label: 'Semi-marathon', labelEn: 'Half marathon', km: 21.0975 },
  { id: 'marathon', label: 'Marathon', labelEn: 'Marathon', km: 42.195 },
];

/** Nom d'une distance dans la langue de la page : « 1 500 m » ou « 1,500 m », « Semi-marathon » ou « Half marathon ». */
export function libelleDistance(distance: DistanceCalcul, langue: Locale = 'fr'): string {
  return langue === 'en' ? distance.labelEn : typographier(distance.label);
}

/** Temps estimé (s) sur une distance cible, à partir d'un temps réalisé (s) sur une distance source (km). */
export function predireRiegel(tempsSourceSec: number, distanceSourceKm: number, distanceCibleKm: number): number {
  if (![tempsSourceSec, distanceSourceKm, distanceCibleKm].every((valeur) => Number.isFinite(valeur) && valeur > 0)) {
    throw new RangeError('Temps et distances doivent être finis et strictement positifs.');
  }
  return tempsSourceSec * Math.pow(distanceCibleKm / distanceSourceKm, EXPOSANT_RIEGEL);
}
