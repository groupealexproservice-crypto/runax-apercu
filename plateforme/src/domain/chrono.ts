/**
 * Chronomètre par horodatage : le temps écoulé se calcule à partir d'instants,
 * jamais en additionnant des tics. Un onglet en arrière-plan ne fait donc pas dériver le temps.
 * Les instants sont en millisecondes (performance.now() ou Date.now()).
 */

export interface Tour {
  /** Numéro du tour, à partir de 1. */
  numero: number;
  /** Temps total au moment du tour. */
  totalMs: number;
  /** Durée du tour. */
  dureeMs: number;
  /** Écart avec le tour précédent (positif = plus lent), null pour le premier. */
  ecartMs: number | null;
}

export interface EtatChrono {
  /** Temps accumulé avant le dernier départ ou la dernière reprise. */
  cumulMs: number;
  /** Instant du dernier départ ou de la dernière reprise, null à l'arrêt. */
  depuis: number | null;
  tours: readonly Tour[];
}

export const chronoInitial: EtatChrono = { cumulMs: 0, depuis: null, tours: [] };

export const enMarche = (e: EtatChrono): boolean => e.depuis !== null;

export function ecoule(e: EtatChrono, maintenant: number): number {
  return e.cumulMs + (e.depuis === null ? 0 : Math.max(0, maintenant - e.depuis));
}

export function demarrer(e: EtatChrono, maintenant: number): EtatChrono {
  return e.depuis === null ? { ...e, depuis: maintenant } : e;
}

export function pause(e: EtatChrono, maintenant: number): EtatChrono {
  return e.depuis === null ? e : { ...e, cumulMs: ecoule(e, maintenant), depuis: null };
}

export function tour(e: EtatChrono, maintenant: number): EtatChrono {
  const totalMs = ecoule(e, maintenant);
  const precedent = e.tours.at(-1);
  const dureeMs = totalMs - (precedent?.totalMs ?? 0);
  if (dureeMs <= 0) return e;
  const nouveau: Tour = {
    numero: e.tours.length + 1,
    totalMs,
    dureeMs,
    ecartMs: precedent ? dureeMs - precedent.dureeMs : null,
  };
  return { ...e, tours: [...e.tours, nouveau] };
}

export const reinitialiser = (): EtatChrono => chronoInitial;

/** Centièmes affichés : tronqués, pour ne jamais annoncer un temps pas encore atteint. */
export function formaterCentiemes(ms: number): string {
  const centiemes = Math.floor(Math.max(0, ms) / 10);
  const c = centiemes % 100;
  const totalS = Math.floor(centiemes / 100);
  const h = Math.floor(totalS / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = totalS % 60;
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
  return h > 0 ? `${h}:${base}` : base;
}

export function formaterEcart(ms: number): string {
  const signe = ms > 0 ? '+' : ms < 0 ? '−' : '±';
  return `${signe}${formaterCentiemes(Math.abs(ms))}`;
}
