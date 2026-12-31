/**
 * Lecture du journal pour une séance à répétitions.
 * Une course le même jour ne prouve pas que les répétitions ont été faites.
 * Seule une séance déjà marquée faite est une correspondance confirmée.
 */

import { courses, metresCourus } from './comptage';
import type { SportSortie } from './sorties';

export interface SortieLue {
  date: string;
  sport: SportSortie;
  distanceM: number;
  dureeS: number;
  titre: string;
  doublonDe: string | null;
}

export type LectureJournalSeance =
  | { etat: 'insuffisante' }
  | { etat: 'partielle'; distanceM: number; dureeS: number; titres: string[] }
  | { etat: 'confirmee' };

export function lireJournalSeanceRepetitions(
  seance: { status: 'planned' | 'done'; localDay: string },
  sorties: readonly SortieLue[],
): LectureJournalSeance {
  if (seance.status === 'done') return { etat: 'confirmee' };
  const courues = courses(sorties.filter((sortie) => sortie.date === seance.localDay));
  if (courues.length === 0) return { etat: 'insuffisante' };
  return {
    etat: 'partielle',
    distanceM: metresCourus(courues),
    dureeS: courues.reduce((somme, sortie) => somme + sortie.dureeS, 0),
    titres: courues.map((sortie) => sortie.titre),
  };
}
