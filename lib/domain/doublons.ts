/**
 * Doublon d'import : même empreinte de fichier, ou même jour avec une distance et une durée trop proches.
 * Les seuils sont ceux déjà appliqués par le journal.
 */

export const ECART_DISTANCE_M = 50;
export const ECART_DUREE_S = 60;

export interface SortieComparable {
  date: string;
  distanceM: number;
  dureeS: number;
  empreinteFichier?: string | null;
}

export function estEmpreinteFichier(valeur: string): boolean {
  return /^[a-f0-9]{64}$/.test(valeur);
}

export function estDoublon(
  existantes: readonly SortieComparable[],
  candidate: SortieComparable & { empreinteFichier?: string | null },
): boolean {
  const empreinte = candidate.empreinteFichier ?? null;
  if (empreinte && estEmpreinteFichier(empreinte)) {
    if (existantes.some((sortie) => sortie.empreinteFichier === empreinte)) return true;
  }
  return existantes.some(
    (sortie) =>
      sortie.date === candidate.date &&
      Math.abs(sortie.distanceM - candidate.distanceM) <= ECART_DISTANCE_M &&
      Math.abs(sortie.dureeS - candidate.dureeS) <= ECART_DUREE_S,
  );
}
