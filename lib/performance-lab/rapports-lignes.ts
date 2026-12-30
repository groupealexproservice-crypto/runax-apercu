/**
 * Lignes de deux périodes côte à côte, communes à la page et au tableur. Fonctions pures. Chaque ligne dit d'où viennent
 * ses nombres : mesurés, déclarés à la main, ou estimés.
 */
import type { LigneDeBloc, NatureAffichee } from '@/lib/i18n/textes/lab-rapports';
import { natureDesSommes, type Bloc } from './blocs';

export type SorteDeValeur = 'metres' | 'secondes' | 'nombre';

export interface LigneBlocs {
  cle: LigneDeBloc;
  sorte: SorteDeValeur;
  /** Null si aucune des deux périodes n'a de séance. */
  nature: NatureAffichee | null;
  avant: number | null;
  apres: number | null;
}

/** Nature commune à des périodes : celles sans séance n'en ont pas. */
export function natureCommune(blocs: readonly Bloc[]): 'mesuree' | 'declaree' | 'mixte' | null {
  const natures = new Set(blocs.filter(({ seances }) => seances > 0).map(natureDesSommes));
  const [seule] = natures;
  return natures.size > 1 ? 'mixte' : (seule ?? null);
}

const LIGNES: readonly (readonly [LigneDeBloc, SorteDeValeur, (bloc: Bloc) => number | null, NatureAffichee?])[] = [
  ['distance', 'metres', (b) => b.distanceM],
  ['courses', 'nombre', (b) => b.courses],
  ['dureeCourse', 'secondes', (b) => b.dureeCourseS],
  ['plusLongue', 'metres', (b) => b.plusLongueM],
  ['seances', 'nombre', (b) => b.seances],
  ['duree', 'secondes', (b) => b.dureeS],
  ['declarees', 'nombre', (b) => b.declarees, 'declaree'],
  ['jours', 'nombre', (b) => b.joursSansSeance],
  ['facile', 'secondes', (b) => b.minutes.facile * 60, 'declaree'],
  ['soutenu', 'secondes', (b) => b.minutes.soutenu * 60, 'declaree'],
  ['dur', 'secondes', (b) => b.minutes.dur * 60, 'declaree'],
  ['inconnu', 'secondes', (b) => b.minutes.inconnu * 60],
  ['charge', 'nombre', (b) => b.charge, 'estimee'],
];

export function lignesDesBlocs({ avant, apres }: { avant: Bloc; apres: Bloc }): LigneBlocs[] {
  const commune = natureCommune([avant, apres]);
  return LIGNES.map(([cle, sorte, lire, nature]) => ({
    cle,
    sorte,
    nature: commune === null ? null : (nature ?? commune),
    avant: lire(avant),
    apres: lire(apres),
  }));
}
