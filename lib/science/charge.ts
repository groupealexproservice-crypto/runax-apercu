/**
 * Charge Foster canonique : RPE × minutes, arrondi.
 * Une durée ou un RPE manquant rend la séance inconnue. Aucun repli par somme de RPE, aucun `?? 0`.
 */

import { chargeSeance } from '@/lib/domain/charge';
import {
  dansFenetreLecture,
  type EtatLecture,
  type FenetreLecture,
  type LectureScientifique,
  type ProvenanceLecture,
  type SourcesLecture,
} from './contrat';
import { origineImportee, origineManuelle, origineStrava, type SeanceScientifique } from './seances';

export const METHODE_CHARGE_FOSTER = 'foster-rpe-minutes';
export const METHODE_VOLUME_COURSE = 'somme-metres-course';

export interface OptionsLectureCanonique {
  fenetre: FenetreLecture | null;
  /** Si vrai, seules les courses autorisées entrent. Un sport absent n’est pas une course. */
  coursesSeulement: boolean;
  exclureStrava: boolean;
  provenance: ProvenanceLecture;
}

function sourcesDe(
  retenues: readonly SeanceScientifique[],
  stravaExclues: number,
  doublonsIgnores: number,
): SourcesLecture {
  const origines = [...new Set(retenues.map((s) => s.origine).filter((o): o is string => o !== undefined))].sort();
  const sports = [...new Set(retenues.map((s) => s.sport).filter((s): s is string => s !== undefined))].sort();
  return {
    origines,
    sports,
    manuelles: retenues.filter((s) => origineManuelle(s.origine)).length,
    importees: retenues.filter((s) => origineImportee(s.origine)).length,
    stravaExclues,
    doublonsIgnores,
  };
}

export function retenirSeances(
  seances: readonly SeanceScientifique[],
  options: OptionsLectureCanonique,
): { retenues: SeanceScientifique[]; sources: SourcesLecture } {
  let stravaExclues = 0;
  let doublonsIgnores = 0;
  const retenues: SeanceScientifique[] = [];
  for (const seance of seances) {
    if (options.fenetre && !dansFenetreLecture(seance.date, options.fenetre)) continue;
    if (options.exclureStrava && origineStrava(seance.origine)) {
      stravaExclues += 1;
      continue;
    }
    if (seance.doublonDe !== null) {
      doublonsIgnores += 1;
      continue;
    }
    if (options.coursesSeulement && seance.sport !== 'course') continue;
    retenues.push(seance);
  }
  return { retenues, sources: sourcesDe(retenues, stravaExclues, doublonsIgnores) };
}

function etatDe(retenues: number, connues: number, inconnues: number): EtatLecture {
  if (retenues === 0) return 'vide';
  if (connues === 0) return 'indisponible';
  if (inconnues > 0) return 'partielle';
  return 'complete';
}

function lecture(
  valeur: number | null,
  etat: EtatLecture,
  unite: LectureScientifique['unite'],
  options: OptionsLectureCanonique,
  sources: SourcesLecture,
  methode: string,
  connues: number,
  inconnues: number,
): LectureScientifique {
  return {
    valeur,
    etat,
    unite,
    fenetre: options.fenetre,
    sources,
    methode,
    provenance: options.provenance,
    connues,
    inconnues,
  };
}

/** Charge de fenêtre. Journal vide : `vide` et `null`. Repos sans séance dans la fenêtre : `vide`, pas un zéro de charge. */
export function lireChargeFoster(
  seances: readonly SeanceScientifique[],
  options: OptionsLectureCanonique,
): LectureScientifique {
  const { retenues, sources } = retenirSeances(seances, options);
  let somme = 0;
  let connues = 0;
  for (const seance of retenues) {
    const charge = seance.dureeS === undefined ? null : chargeSeance(seance.rpe, seance.dureeS);
    if (charge === null) continue;
    somme += charge;
    connues += 1;
  }
  const inconnues = retenues.length - connues;
  const etat = etatDe(retenues.length, connues, inconnues);
  return lecture(
    etat === 'vide' || etat === 'indisponible' ? null : somme,
    etat,
    'points-foster',
    options,
    sources,
    METHODE_CHARGE_FOSTER,
    connues,
    inconnues,
  );
}

/**
 * Charge d’un jour civil. Aucune séance : repos mesuré, valeur 0, état `complete`.
 * Une séance sans charge calculable : `indisponible` ou `partielle`, jamais 0 inventé.
 */
export function lireChargeQuotidienne(
  seances: readonly SeanceScientifique[],
  jour: string,
  options: Omit<OptionsLectureCanonique, 'fenetre'>,
): LectureScientifique {
  const fenetre: FenetreLecture = {
    debutExclus: new Date(Date.parse(`${jour}T00:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10),
    finIncluse: jour,
    fuseau: 'America/Montreal',
  };
  const lectureJour = lireChargeFoster(seances, { ...options, fenetre });
  if (lectureJour.etat !== 'vide') return lectureJour;
  const presentes = seances.filter((s) => s.date === jour);
  if (presentes.length > 0) {
    return { ...lectureJour, valeur: null, etat: 'indisponible' };
  }
  return {
    ...lectureJour,
    valeur: 0,
    etat: 'complete',
    methode: METHODE_CHARGE_FOSTER,
  };
}

/** Volume des courses retenues. Fenêtre sans course : `vide` et `null`, distinct d’un zéro mesuré. */
export function lireVolumeCourse(
  seances: readonly SeanceScientifique[],
  options: OptionsLectureCanonique,
): LectureScientifique {
  const { retenues, sources } = retenirSeances(seances, { ...options, coursesSeulement: true });
  if (retenues.length === 0) {
    return lecture(null, 'vide', 'm', options, sources, METHODE_VOLUME_COURSE, 0, 0);
  }
  let metres = 0;
  let connues = 0;
  for (const seance of retenues) {
    if (!Number.isFinite(seance.distanceM) || seance.distanceM <= 0) continue;
    metres += seance.distanceM;
    connues += 1;
  }
  const inconnues = retenues.length - connues;
  const etat = etatDe(retenues.length, connues, inconnues);
  return lecture(
    etat === 'indisponible' ? null : metres,
    etat,
    'm',
    options,
    sources,
    METHODE_VOLUME_COURSE,
    connues,
    inconnues,
  );
}

export function optionsCanoniques(
  fenetre: FenetreLecture | null,
  pile: ProvenanceLecture['pile'] = 'core',
): OptionsLectureCanonique {
  return {
    fenetre,
    coursesSeulement: true,
    exclureStrava: true,
    provenance: { pile, fonction: pile === 'core' ? 'lireChargeFoster' : `adaptateur-${pile}` },
  };
}
