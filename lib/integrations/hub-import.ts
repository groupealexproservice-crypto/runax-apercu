/**
 * Data Hub d’import : une activité normalisée n’entre dans une lecture que si elle n’est pas un doublon
 * et si son origine n’est pas Strava. Les calculs scientifiques continuent d’exclure Strava comme avant.
 */
import { sortieDeSource, type ActiviteRecue } from '@/lib/domain/connecteurs';
import { usageIaAutorise } from '@/lib/domain/sorties';
import { dedoublonnerSources, type SortieImport, type SourceImport } from './dedoublonnage';

export interface LectureImportHub {
  retenues: SortieImport[];
  doublons: number;
  stravaExclues: number;
  metres: number;
}

export function lireImportHub(sorties: readonly SortieImport[]): LectureImportHub {
  const { retenues, doublons } = dedoublonnerSources(sorties);
  const autorisees = retenues.filter((s) => usageIaAutorise(s.source === 'strava' ? 'strava' : 'connecteur'));
  return {
    retenues: autorisees,
    doublons: doublons.size,
    stravaExclues: sorties.filter((s) => s.source === 'strava').length,
    metres: autorisees.reduce((somme, s) => somme + s.distanceM, 0),
  };
}

export function sortieDepuisActivite(
  id: string,
  source: SourceImport,
  activite: ActiviteRecue,
  maintenant: Date,
): SortieImport | null {
  const lue = sortieDeSource(activite, maintenant);
  if (typeof lue === 'string') return null;
  return {
    id,
    source,
    date: lue.valeur.date,
    distanceM: lue.valeur.distanceM,
    dureeS: lue.valeur.dureeS,
    debutLe: lue.depart.debutLe,
    creeLe: maintenant.toISOString(),
  };
}
