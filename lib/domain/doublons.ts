/**
 * Doublons : la même sortie venue de deux sources (une montre et un téléphone, un fichier et une saisie à la main), ou le
 * même fichier envoyé deux fois. Une seule règle sert à l'import, aux challenges collectifs et au bilan de course.
 */

export const ECART_DISTANCE_M = 50;
export const ECART_DUREE_S = 60;

export interface SortieComparable {
  date: string;
  distanceM: number;
  dureeS: number;
  empreinteFichier?: string | null;
  /** Instant du départ (ISO 8601, UTC), quand la source le donne. */
  debutLe?: string | null;
}

export function estEmpreinteFichier(valeur: string): boolean {
  return /^[a-f0-9]{64}$/.test(valeur);
}

/**
 * Vrai si deux sorties décrivent sans doute la même course. Même fichier : oui. Deux heures de départ connues : oui si
 * les sorties se chevauchent sur plus de la moitié de la plus courte, car personne ne court deux fois en même temps.
 * Sinon : même jour, 50 m et 60 s d'écart au plus.
 */
export function sontLaMemeSortie(a: SortieComparable, b: SortieComparable): boolean {
  const empreinte = a.empreinteFichier ?? null;
  if (empreinte !== null && estEmpreinteFichier(empreinte) && empreinte === b.empreinteFichier) return true;
  if (a.debutLe && b.debutLe) {
    const [debutA, debutB] = [Date.parse(a.debutLe), Date.parse(b.debutLe)];
    const commun =
      Math.min(debutA + a.dureeS * 1000, debutB + b.dureeS * 1000) - Math.max(debutA, debutB);
    return commun > (Math.min(a.dureeS, b.dureeS) * 1000) / 2;
  }
  return (
    a.date === b.date &&
    Math.abs(a.distanceM - b.distanceM) <= ECART_DISTANCE_M &&
    Math.abs(a.dureeS - b.dureeS) <= ECART_DUREE_S
  );
}

export function estDoublon(existantes: readonly SortieComparable[], candidate: SortieComparable): boolean {
  return existantes.some((sortie) => sontLaMemeSortie(sortie, candidate));
}

export interface SortieDeSource extends SortieComparable {
  id: string;
  origine: string;
  creeLe: string;
  /** La personne a dit que ce n'est pas un doublon. */
  distincte?: boolean;
}

/** Une source mesurée passe avant une saisie à la main ; à égalité, la première enregistrée. */
function parPreference(a: SortieDeSource, b: SortieDeSource): number {
  return (
    Number(a.origine === 'saisie') - Number(b.origine === 'saisie') ||
    a.creeLe.localeCompare(b.creeLe) ||
    a.id.localeCompare(b.id)
  );
}

/** Sorties qui en répètent une autre : identifiant du doublon -> identifiant de la sortie gardée. */
export function doublonsParmi(sorties: readonly SortieDeSource[]): Map<string, string> {
  const gardees: SortieDeSource[] = [];
  const doublons = new Map<string, string>();
  for (const sortie of [...sorties].sort(parPreference)) {
    const originale = sortie.distincte ? undefined : gardees.find((gardee) => sontLaMemeSortie(gardee, sortie));
    if (originale === undefined) gardees.push(sortie);
    else doublons.set(sortie.id, originale.id);
  }
  return doublons;
}

/** Les sorties sans leurs doublons, dans l'ordre reçu. */
export function sansDoublons<T extends SortieDeSource>(sorties: readonly T[]): T[] {
  const doublons = doublonsParmi(sorties);
  return sorties.filter((sortie) => !doublons.has(sortie.id));
}
