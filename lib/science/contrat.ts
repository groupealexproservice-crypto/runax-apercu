/**
 * Contrat de lecture BENEX SCIENTIFIC CORE.
 * Une donnée absente n’est jamais un zéro. Un zéro n’est une mesure que dans l’état `complete`.
 * Aucun moteur n’est déclaré terminé par ce contrat.
 */

export const ETATS_LECTURE = ['complete', 'partielle', 'indisponible', 'vide'] as const;
export type EtatLecture = (typeof ETATS_LECTURE)[number];

export const FUSEAU_SCIENCE = 'America/Montreal' as const;

export type UniteLecture = 'points-foster' | 'm' | 's' | 's/km' | 'ratio' | 'score' | 'nombre';

export type PileScientifique = 'core' | 'intelligence' | 'performance-lab' | 'domaine';

export interface FenetreLecture {
  debutExclus: string;
  finIncluse: string;
  fuseau: typeof FUSEAU_SCIENCE;
}

export interface SourcesLecture {
  origines: readonly string[];
  sports: readonly string[];
  manuelles: number;
  importees: number;
  stravaExclues: number;
  doublonsIgnores: number;
}

export interface ProvenanceLecture {
  pile: PileScientifique;
  fonction: string;
}

export interface LectureScientifique<V = number> {
  valeur: V | null;
  etat: EtatLecture;
  unite: UniteLecture;
  fenetre: FenetreLecture | null;
  sources: SourcesLecture;
  methode: string;
  provenance: ProvenanceLecture;
  /** Séances dont la grandeur a pu être mesurée. */
  connues: number;
  /** Séances retenues dont la grandeur manque. Jamais converties en zéro. */
  inconnues: number;
}

export const SOURCES_VIDES: SourcesLecture = {
  origines: [],
  sports: [],
  manuelles: 0,
  importees: 0,
  stravaExclues: 0,
  doublonsIgnores: 0,
};

export function fenetreGlissante(finIncluse: string, jours: number): FenetreLecture {
  const instant = Date.parse(`${finIncluse}T00:00:00.000Z`) - jours * 86_400_000;
  return {
    debutExclus: new Date(instant).toISOString().slice(0, 10),
    finIncluse,
    fuseau: FUSEAU_SCIENCE,
  };
}

export function dansFenetreLecture(date: string, fenetre: FenetreLecture): boolean {
  return date > fenetre.debutExclus && date <= fenetre.finIncluse;
}

/** Une comparaison n’utilise la valeur que si la lecture est complète. */
export function valeurComparable(lecture: LectureScientifique): number | null {
  return lecture.etat === 'complete' ? lecture.valeur : null;
}

export function lecturesEquivalentes(a: LectureScientifique, b: LectureScientifique): boolean {
  return (
    a.valeur === b.valeur &&
    a.etat === b.etat &&
    a.unite === b.unite &&
    a.methode === b.methode &&
    a.connues === b.connues &&
    a.inconnues === b.inconnues &&
    a.fenetre?.debutExclus === b.fenetre?.debutExclus &&
    a.fenetre?.finIncluse === b.fenetre?.finIncluse
  );
}
