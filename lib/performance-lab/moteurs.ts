/**
 * Assemblage des lectures P1 : méthodes, prédiction, signaux, athlète numérique, hub.
 * LabV1 n'est pas modifié.
 */

import type { TerrainSortie } from '@/lib/domain/sorties';
import type { ConflitTest } from './essais';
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
  /** `null` : pas assez de courses pour comparer l’allure. */
  allureComparable: boolean | null;
  athlete: AthleteNumerique;
  hub: LectureHub;
}

export function assemblerMoteurs(entree: {
  aujourdhui: string;
  effort: EffortSource | null;
  sourcePrediction?: 'test-valide' | 'effort-journal';
  conflitTest?: ConflitTest | null;
  joursSansSeance?: number | null;
  distanceCibleM: number | null;
  terrainVise?: TerrainSortie | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesRpeEleve: number;
  fatigueDeclaree: number | null;
  joursJournal: number | null;
  acwr?: number | null;
  monotonie?: number | null;
  allureRalentie?: boolean | null;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  sorties: readonly { distanceM: number; origine: string; doublonDe: string | null; sport?: string }[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
}): MoteursLab {
  return {
    version: 1,
    methodes: METHODES,
    prediction: predireCourse(entree.effort, entree.distanceCibleM, entree.aujourdhui, {
      source: entree.sourcePrediction,
      conflitTest: entree.conflitTest,
      joursSansSeance: entree.joursSansSeance,
      terrainVise: entree.terrainVise,
    }),
    signaux: signauxPrudents({
      chargeRecente: entree.chargeRecente,
      chargePrecedente: entree.chargePrecedente,
      seancesRpeEleve: entree.seancesRpeEleve,
      fatigueDeclaree: entree.fatigueDeclaree,
      joursJournal: entree.joursJournal,
      acwr: entree.acwr,
      joursSansSeance: entree.joursSansSeance,
      monotonie: entree.monotonie,
      allureRalentie: entree.allureRalentie,
    }),
    allureComparable: entree.allureRalentie ?? null,
    athlete: assemblerAthleteNumerique({
      discipline: entree.discipline,
      objectif: entree.objectif,
      versionProfil: entree.versionProfil,
      seances: entree.sorties,
      // Comme dans Intelligence : une date de réalisation future ne participe pas à la lecture du jour civil.
      tests: entree.tests.filter((test) => test.date <= entree.aujourdhui),
    }),
    hub: lireHub(entree.sorties),
  };
}
