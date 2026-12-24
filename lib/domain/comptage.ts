/**
 * Ce que le journal additionne. Une même sortie venue de deux sources compte une fois. Les kilomètres, les allures et
 * les records viennent de la course à pied ; la durée et la charge gardent toutes les activités, car une longue marche
 * ou une sortie à vélo fatigue aussi. Chaque calcul passe par ici : aucune page ne refait la règle.
 */

import type { SportSortie } from './sorties';

export interface SortieComptee {
  /** Sortie du journal que celle-ci répète (lib/domain/doublons.ts) ; null si elle n'en répète aucune. */
  doublonDe: string | null;
}

export interface SortieCourable extends SortieComptee {
  sport: SportSortie;
  distanceM: number;
}

/** Les sorties, chacune une fois : pour la durée, la charge et le nombre de séances. */
export function uneFois<T extends SortieComptee>(sorties: readonly T[]): T[] {
  return sorties.filter((sortie) => sortie.doublonDe === null);
}

/** Les courses à pied, chacune une fois : pour les kilomètres, les allures et les records. */
export function courses<T extends Omit<SortieCourable, 'distanceM'>>(sorties: readonly T[]): T[] {
  return uneFois(sorties).filter((sortie) => sortie.sport === 'course');
}

export function metresCourus(sorties: readonly SortieCourable[]): number {
  return courses(sorties).reduce((total, sortie) => total + sortie.distanceM, 0);
}

export interface Jumelle<T> {
  /** L'autre enregistrement de la même sortie. */
  autre: T;
  /** Celle que les totaux laissent de côté : l'autre, ou celle qui est ouverte. */
  laisseeId: string;
}

/** L'autre enregistrement d'une sortie du journal : celui qu'elle répète, ou le premier qui la répète. */
export function jumelleDe<T extends SortieComptee & { id: string }>(
  journal: readonly T[],
  id: string,
): Jumelle<T> | null {
  const repetee = journal.find((sortie) => sortie.id === id)?.doublonDe ?? null;
  const autre = journal.find((sortie) => (repetee === null ? sortie.doublonDe === id : sortie.id === repetee));
  return autre ? { autre, laisseeId: repetee === null ? autre.id : id } : null;
}
