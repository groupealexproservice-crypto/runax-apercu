/**
 * Assemblage des lectures P1 : méthodes, prédiction, signaux, athlète numérique, hub.
 * LabV1 n'est pas modifié.
 */

import { assemblerAthleteNumerique, type AthleteNumerique } from './athlete-numerique';
import { lireHub, type LectureHub } from './hub';
import { METHODES, type MethodeScientifique } from './methodes';
import { predireCourse, type EffortSource, type PredictionCourse } from './prediction';
import { signauxPrudents, type SignalPrudent } from './signaux';

export interface MoteursLab {
  version: 1;
  methodes: readonly MethodeScientifique[];
  prediction: PredictionCourse;
  signaux: SignalPrudent[];
  athlete: AthleteNumerique;
  hub: LectureHub;
}

export function assemblerMoteurs(entree: {
  aujourdhui: string;
  effort: EffortSource | null;
  distanceCibleM: number | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesRpeEleve: number;
  fatigueDeclaree: number | null;
  joursJournal: number | null;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  sorties: readonly { distanceM: number; origine: string; doublonDe: string | null }[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
}): MoteursLab {
  return {
    version: 1,
    methodes: METHODES,
    prediction: predireCourse(entree.effort, entree.distanceCibleM, entree.aujourdhui),
    signaux: signauxPrudents({
      chargeRecente: entree.chargeRecente,
      chargePrecedente: entree.chargePrecedente,
      seancesRpeEleve: entree.seancesRpeEleve,
      fatigueDeclaree: entree.fatigueDeclaree,
      joursJournal: entree.joursJournal,
    }),
    athlete: assemblerAthleteNumerique({
      discipline: entree.discipline,
      objectif: entree.objectif,
      versionProfil: entree.versionProfil,
      seances: entree.sorties,
      tests: entree.tests,
      aujourdhui: entree.aujourdhui,
    }),
    hub: lireHub(entree.sorties),
  };
}
