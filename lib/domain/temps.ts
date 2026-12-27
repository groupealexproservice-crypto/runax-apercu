/**
 * Temps, allures et vitesses. Fonctions pures : aucune lecture de l'horloge, aucun effet de bord.
 * Convention : un temps est exprimé en secondes, une allure en secondes par kilomètre.
 */

import type { Locale } from '@/lib/i18n/locales';

const pad = (n: number): string => String(n).padStart(2, '0');

/** Bornes de saisie du calculateur public, alignées sur la durée positive à la seconde et le maximum du journal. */
export const DUREE_MIN_CALCUL_S = 1;
export const DUREE_MAX_CALCUL_S = 72 * 3600;

/**
 * Lit un temps saisi par l'utilisateur : « 45:12 », « 1:23:45 », « 45 » (secondes), virgule ou point.
 * Retourne null pour une saisie invalide ou une durée hors bornes (1 seconde à 72 heures), y compris non finie.
 */
export function parseTemps(saisie: string): number | null {
  const texte = saisie.trim().replace(',', '.');
  if (texte === '') return null;
  const parties = texte.split(':');
  if (parties.length > 3) return null;
  if (!parties.every((p) => /^\d+(\.\d+)?$/.test(p))) return null;
  const nombres = parties.map(Number);
  const dernier = nombres[nombres.length - 1] ?? 0;
  if (parties.length >= 2 && dernier >= 60) return null;
  if (parties.length === 3 && (nombres[1] ?? 0) >= 60) return null;
  const total = nombres.reduce((somme, n) => somme * 60 + n, 0);
  return Number.isFinite(total) && total >= DUREE_MIN_CALCUL_S && total <= DUREE_MAX_CALCUL_S ? total : null;
}

/** « 1:23:45 » ou « 45:12 ». Les secondes sont arrondies à l'unité la plus proche. */
export function formaterTemps(secondes: number): string {
  if (!Number.isFinite(secondes) || secondes < 0) return '—';
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** « 4:32 /km ». Une allure absente ou impossible s'affiche « — ». */
export function formaterAllure(secondesParKm: number): string {
  if (!Number.isFinite(secondesParKm) || secondesParKm <= 0) return '—';
  let total = Math.round(secondesParKm);
  const m = Math.floor(total / 60);
  total -= m * 60;
  return `${m}:${pad(total)} /km`;
}

/** Allure (s/km) à partir d'une distance (km) et d'un temps (s). */
export function allureDepuisTemps(distanceKm: number, tempsSec: number): number {
  return tempsSec / distanceKm;
}

/** Temps (s) à partir d'une distance (km) et d'une allure (s/km). */
export function tempsDepuisAllure(distanceKm: number, allureSecKm: number): number {
  return allureSecKm * distanceKm;
}

/** « 12,0 km/h » en français, « 12.0 km/h » en anglais : une décimale. Une vitesse impossible s'affiche « — ». */
export function formaterVitesse(kmh: number, langue: Locale = 'fr'): string {
  if (!Number.isFinite(kmh) || kmh <= 0) return '—';
  const texte = kmh.toFixed(1);
  return `${langue === 'en' ? texte : texte.replace('.', ',')} km/h`;
}

/** Vitesse en km/h à partir d'une allure en s/km. */
export function vitesseKmh(allureSecKm: number): number {
  return 3600 / allureSecKm;
}

/** Allure (s/km) à partir d'une vitesse en km/h. */
export function allureDepuisVitesse(kmh: number): number {
  return 3600 / kmh;
}

export interface Passage {
  km: number;
  tempsCumule: number;
}

/**
 * Temps de passage à intervalles réguliers, pour une allure constante.
 * Retourne un passage par kilomètre jusqu'à la distance demandée (et la distance finale).
 */
export function passages(allureSecKm: number, distanceKm: number, pas = 1): Passage[] {
  const resultat: Passage[] = [];
  for (let km = pas; km < distanceKm - 1e-9; km += pas) {
    resultat.push({ km: round2(km), tempsCumule: allureSecKm * km });
  }
  resultat.push({ km: round2(distanceKm), tempsCumule: allureSecKm * distanceKm });
  return resultat;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
