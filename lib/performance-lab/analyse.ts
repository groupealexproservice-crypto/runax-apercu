/**
 * Comparaison prévu / réalisé, et séances compatibles. Aucun diagnostic, aucun score.
 * La durée d'effort d'une séance du journal est `dureeS` ; le temps écoulé n'est connu que si un départ est gardé.
 */

import { courses } from '@/lib/domain/comptage';
import type { SportSortie, TerrainSortie } from '@/lib/domain/sorties';

export interface SeanceComparable {
  id: string;
  date: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  type: string;
  distanceM: number;
  dureeS: number;
  doublonDe: string | null;
}

export interface PrevuLab {
  date: string;
  dureeS: number;
  distanceM: number | null;
}

export interface EcartPrevu {
  /** Durée réalisée moins durée prévue, en secondes. Négatif : plus court que prévu. */
  deltaS: number;
  methode: 'meme-jour-une-course';
}

/**
 * Rapprochement fiable : une seule course dédoublonnée ce jour-là, et un seul prévu de course ce jour-là.
 * Sinon le prévu reste inconnu (null), sans invention.
 */
export function prevuDuJour(
  date: string,
  seances: readonly SeanceComparable[],
  prevus: readonly PrevuLab[],
): number | null {
  const coursesDuJour = courses(seances).filter((s) => s.date === date);
  const prevusDuJour = prevus.filter((p) => p.date === date);
  if (coursesDuJour.length !== 1 || prevusDuJour.length !== 1) return null;
  const prevu = prevusDuJour[0];
  const course = coursesDuJour[0];
  if (!prevu || !course) return null;
  if (prevu.distanceM !== null && Math.abs(prevu.distanceM - course.distanceM) > 50) return null;
  return prevu.dureeS;
}

export function ecartPrevuRealise(dureeS: number, prevuS: number | null): EcartPrevu | null {
  if (prevuS === null) return null;
  return { deltaS: dureeS - prevuS, methode: 'meme-jour-une-course' };
}

/** Deux séances se comparent si discipline, terrain, format et distance le permettent. La plus courte fait au moins 98 % de l'autre. */
export function seancesCompatibles(a: SeanceComparable, b: SeanceComparable): boolean {
  if (a.sport !== b.sport) return false;
  if ((a.terrain ?? null) !== (b.terrain ?? null)) return false;
  if (a.type !== b.type) return false;
  if (a.distanceM <= 0 || b.distanceM <= 0) return false;
  return Math.min(a.distanceM, b.distanceM) / Math.max(a.distanceM, b.distanceM) >= 0.98;
}

/**
 * Durée d'effort : celle gardée au journal.
 * Temps écoulé : seulement si un départ et une durée existent ; sinon inconnu.
 */
export function tempsEcouleS(debutLe: string | null, dureeS: number): number | null {
  if (!debutLe || !Number.isFinite(dureeS) || dureeS < 0) return null;
  const debut = Date.parse(debutLe);
  if (Number.isNaN(debut)) return null;
  return dureeS;
}
