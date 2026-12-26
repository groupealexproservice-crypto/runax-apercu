/**
 * Unités du Performance Lab. Le journal garde des mètres et des secondes.
 * Le mile international vaut 1 609,344 m. L'affichage n'invente aucune décimale au-delà de la conversion.
 */

export const METRES_PAR_MILE = 1609.344;

export type UniteDistance = 'm' | 'km' | 'mi';

export function metresDepuis(valeur: number, unite: UniteDistance): number | null {
  if (!Number.isFinite(valeur) || valeur < 0) return null;
  if (unite === 'm') return valeur;
  if (unite === 'km') return valeur * 1000;
  return valeur * METRES_PAR_MILE;
}

export function depuisMetres(metres: number, unite: UniteDistance): number | null {
  if (!Number.isFinite(metres) || metres < 0) return null;
  if (unite === 'm') return metres;
  if (unite === 'km') return metres / 1000;
  return metres / METRES_PAR_MILE;
}

/** Allure en secondes par kilomètre. Null si la distance ou la durée ne permettent pas le calcul. */
export function allureSecParKm(metres: number, dureeS: number): number | null {
  if (!Number.isFinite(metres) || !Number.isFinite(dureeS) || metres <= 0 || dureeS <= 0) return null;
  return dureeS / (metres / 1000);
}
