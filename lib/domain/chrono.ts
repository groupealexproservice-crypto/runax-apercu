/**
 * Chronomètre pur : l'appelant fournit l'instant (horodatage en millisecondes).
 * Le temps est donc exact même après une mise en veille, et les tests n'ont pas besoin d'horloge.
 */

import type { Locale } from '@/lib/i18n/locales';

export interface EtatChrono {
  /** Instant de la dernière mise en marche, ou null si arrêté. */
  demarreA: number | null;
  /** Temps accumulé avant la dernière mise en marche (ms). */
  cumulMs: number;
  /** Temps total (ms) au moment où chaque tour a été marqué. */
  tours: number[];
}

export const CHRONO_INITIAL: EtatChrono = { demarreA: null, cumulMs: 0, tours: [] };

export function tempsEcouleMs(etat: EtatChrono, maintenant: number): number {
  const courant = etat.demarreA === null ? 0 : Math.max(0, maintenant - etat.demarreA);
  return etat.cumulMs + courant;
}

export function demarrer(etat: EtatChrono, maintenant: number): EtatChrono {
  if (etat.demarreA !== null) return etat;
  return { ...etat, demarreA: maintenant };
}

export function mettreEnPause(etat: EtatChrono, maintenant: number): EtatChrono {
  if (etat.demarreA === null) return etat;
  return { ...etat, demarreA: null, cumulMs: tempsEcouleMs(etat, maintenant) };
}

export function marquerTour(etat: EtatChrono, maintenant: number): EtatChrono {
  return { ...etat, tours: [...etat.tours, tempsEcouleMs(etat, maintenant)] };
}

export function reinitialiser(): EtatChrono {
  return CHRONO_INITIAL;
}

export interface LigneTour {
  numero: number;
  tempsCumuleMs: number;
  tempsTourMs: number;
  ecartPrecedentMs: number | null;
}

/** Liste des tours : temps cumulé, temps du tour, écart avec le tour précédent. */
export function lignesTours(tours: number[]): LigneTour[] {
  return tours.map((cumule, i) => {
    const precedent = i === 0 ? 0 : (tours[i - 1] ?? 0);
    const tempsTour = cumule - precedent;
    const tourPrecedent = i === 0 ? null : (tours[i - 1] ?? 0) - (i >= 2 ? (tours[i - 2] ?? 0) : 0);
    return {
      numero: i + 1,
      tempsCumuleMs: cumule,
      tempsTourMs: tempsTour,
      ecartPrecedentMs: tourPrecedent === null ? null : tempsTour - tourPrecedent,
    };
  });
}

/**
 * Affichage au centième : « 1:02,35 » ou « 1:02:03,35 » en français, « 1:02.35 » en anglais. Les centièmes sont
 * tronqués, pas arrondis.
 */
export function formaterChrono(ms: number, langue: Locale = 'fr'): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  const centiemes = cs % 100;
  const totalSec = Math.floor(cs / 100);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const partie = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  return `${partie}${langue === 'en' ? '.' : ','}${pad(centiemes)}`;
}
