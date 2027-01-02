/**
 * Dédoublonnage entre sources : la même sortie venue de Garmin, COROS, Strava ou d’un fichier.
 * Une source Strava ne masque jamais une source autorisée. L’exclusion Strava des calculs reste celle du journal.
 */
import { sontLaMemeSortie, type SortieComparable } from '@/lib/domain/doublons';
import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';

export type SourceImport = 'garmin' | 'coros' | 'strava' | 'fichier' | 'saisie' | 'direct' | 'connecteur';

export interface SortieImport extends SortieComparable {
  id: string;
  source: SourceImport;
  creeLe: string;
}

function origineDe(source: SourceImport): OrigineSortie {
  if (source === 'strava') return 'strava';
  if (source === 'fichier') return 'fichier';
  if (source === 'saisie') return 'saisie';
  if (source === 'direct') return 'direct';
  return 'connecteur';
}

/** Une source autorisée passe avant Strava ; une mesure passe avant une saisie ; à égalité, la première enregistrée. */
function rang(sortie: SortieImport): number {
  const autorisee = usageIaAutorise(origineDe(sortie.source)) ? 0 : 1;
  const mesuree = sortie.source === 'saisie' ? 1 : 0;
  return autorisee * 10 + mesuree;
}

export function dedoublonnerSources(sorties: readonly SortieImport[]): {
  retenues: SortieImport[];
  doublons: Map<string, string>;
} {
  const ordonnees = [...sorties].sort(
    (a, b) => rang(a) - rang(b) || a.creeLe.localeCompare(b.creeLe) || a.id.localeCompare(b.id),
  );
  const retenues: SortieImport[] = [];
  const doublons = new Map<string, string>();
  for (const sortie of ordonnees) {
    const originale = retenues.find((gardee) => sontLaMemeSortie(gardee, sortie));
    if (originale) doublons.set(sortie.id, originale.id);
    else retenues.push(sortie);
  }
  return { retenues, doublons };
}

/** Vrai si cette candidate répète une sortie déjà retenue. */
export function dejaImportee(existantes: readonly SortieImport[], candidate: SortieImport): boolean {
  return dedoublonnerSources([...existantes, candidate]).doublons.has(candidate.id);
}
