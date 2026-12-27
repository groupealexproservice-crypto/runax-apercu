/**
 * BENEX Race Predictor — estimation chronométrique, version 2.
 * Formule de Riegel (1981) : T2 = T1 × (D2 / D1)^1,06.
 * Un test validé est préféré. Un effort trop court, trop ancien ou d’allure invraisemblable est refusé.
 * Le résultat est une estimation, jamais un chrono promis.
 */

import { predireRiegel } from '@/lib/domain/riegel';
import { joursEntre } from './dates';
import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { estOrigineStrava } from './filtres';

export type ConfiancePrediction = 'insuffisante' | 'moyenne' | 'elevee';

export interface EffortSource {
  distanceM: number;
  dureeS: number;
  date: string;
  origine?: string;
  doublonDe?: string | null;
  sport?: string;
  deniveleM?: number | null;
}

export interface TestCourse {
  protocole: string;
  date: string;
  distanceM: number;
  dureeS: number;
  valideHumain: boolean;
}

export interface PredictionCourse {
  version: 3;
  methodeId: 'riegel-1981';
  distanceCibleM: number | null;
  estimeS: number | null;
  basS: number | null;
  hautS: number | null;
  confiance: ConfiancePrediction;
  source: 'test-valide' | 'effort-journal' | null;
  hypotheses: string;
  hypothesesEn: string;
  facteurs: string[];
  explications: FacteurExplique[];
  nature: 'estimation';
  diagnostic: false;
}

export const DISTANCE_MIN_PREDICTION_M = 1500;
export const ALLURE_MIN_S_KM = 150;
export const ALLURE_MAX_S_KM = 720;

const HYPOTHESES_FR = 'Forme et conditions comparables. Distance source et cible strictement positives.';
const HYPOTHESES_EN = 'Comparable fitness and conditions. Source and target distances strictly positive.';

/** Fourchette documentée : 3 % si les distances sont proches, 6 % sinon, 8 % si l’effort a plus de 90 jours. */
export function margePrediction(distanceSourceM: number, distanceCibleM: number, ageJours: number | null): number {
  if (ageJours !== null && ageJours > 90) return 0.08;
  const rapport = distanceCibleM / distanceSourceM;
  return rapport >= 0.5 && rapport <= 2 ? 0.03 : 0.06;
}

export function allureSKm(distanceM: number, dureeS: number): number | null {
  if (distanceM <= 0 || dureeS <= 0) return null;
  return dureeS / (distanceM / 1000);
}

export function effortPredictionValide(effort: EffortSource, aujourdhui: string): boolean {
  if (estOrigineStrava(effort.origine)) return false;
  if (effort.doublonDe) return false;
  if (effort.sport !== undefined && effort.sport !== 'course') return false;
  if (effort.date > aujourdhui) return false;
  if (effort.distanceM < DISTANCE_MIN_PREDICTION_M || effort.dureeS <= 0) return false;
  const allure = allureSKm(effort.distanceM, effort.dureeS);
  if (allure === null || allure < ALLURE_MIN_S_KM || allure > ALLURE_MAX_S_KM) return false;
  return true;
}

function equivalent10k(effort: EffortSource): number {
  return predireRiegel(effort.dureeS, effort.distanceM / 1000, 10);
}

export function choisirEffortPrediction(
  efforts: readonly EffortSource[],
  tests: readonly TestCourse[],
  aujourdhui: string,
): { effort: EffortSource; source: 'test-valide' | 'effort-journal' } | null {
  const testsValides = tests
    .filter(
      (t) =>
        t.valideHumain &&
        t.date <= aujourdhui &&
        effortPredictionValide({ distanceM: t.distanceM, dureeS: t.dureeS, date: t.date }, aujourdhui),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.protocole.localeCompare(b.protocole));
  const test = testsValides[0];
  if (test) {
    return {
      effort: { distanceM: test.distanceM, dureeS: test.dureeS, date: test.date },
      source: 'test-valide',
    };
  }
  const candidats = efforts.filter((e) => effortPredictionValide(e, aujourdhui));
  if (candidats.length === 0) return null;
  const meilleur = [...candidats].sort(
    (a, b) => equivalent10k(a) - equivalent10k(b) || b.date.localeCompare(a.date),
  )[0];
  return meilleur ? { effort: meilleur, source: 'effort-journal' } : null;
}

function vide(distanceCibleM: number | null, facteurs: string[]): PredictionCourse {
  return {
    version: 3,
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS: null,
    basS: null,
    hautS: null,
    confiance: 'insuffisante',
    source: null,
    hypotheses: HYPOTHESES_FR,
    hypothesesEn: HYPOTHESES_EN,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}

export function predireCourseIntelligence(
  effort: EffortSource | null,
  distanceCibleM: number | null,
  aujourdhui: string,
  options: { source?: 'test-valide' | 'effort-journal'; joursSansSeance?: number | null } = {},
): PredictionCourse {
  if (distanceCibleM === null || !Number.isFinite(distanceCibleM) || distanceCibleM <= 0) {
    return vide(distanceCibleM, ['cible-absente']);
  }
  if (!effort) return vide(distanceCibleM, ['prediction-riegel']);
  if (estOrigineStrava(effort.origine)) return vide(distanceCibleM, ['strava-exclu']);
  if (effort.distanceM < DISTANCE_MIN_PREDICTION_M || effort.dureeS <= 0) {
    return vide(distanceCibleM, ['effort-trop-court']);
  }
  const allure = allureSKm(effort.distanceM, effort.dureeS);
  if (allure === null || allure < ALLURE_MIN_S_KM || allure > ALLURE_MAX_S_KM) {
    return vide(distanceCibleM, ['allure-invraisemblable']);
  }

  const estimeS = Math.round(predireRiegel(effort.dureeS, effort.distanceM / 1000, distanceCibleM / 1000));
  const age = joursEntre(effort.date, aujourdhui);
  const marge = margePrediction(effort.distanceM, distanceCibleM, age);
  const rapport = distanceCibleM / effort.distanceM;
  const joursConnus =
    options.joursSansSeance !== undefined &&
    options.joursSansSeance !== null &&
    Number.isFinite(options.joursSansSeance);
  const reprise = joursConnus && (options.joursSansSeance ?? 0) >= 10;
  let confiance: ConfiancePrediction =
    joursConnus && age !== null && age >= 0 && age <= 90 && rapport >= 0.7 && rapport <= 1.5 && effort.distanceM >= 3000
      ? 'elevee'
      : 'moyenne';
  if (age !== null && age > 90) confiance = 'moyenne';
  if (reprise && confiance === 'elevee') confiance = 'moyenne';
  if (!joursConnus) confiance = 'moyenne';
  const deniveleConnu = effort.deniveleM !== null && effort.deniveleM !== undefined && effort.deniveleM > 0;
  if (deniveleConnu && confiance === 'elevee') confiance = 'moyenne';

  const facteurs = [
    'prediction-riegel',
    ...(options.source === 'test-valide' ? ['test-valide-prefere'] : []),
    ...(age !== null && age > 90 ? ['effort-ancien'] : []),
    ...(reprise ? ['reprise-confiance-baisse'] : []),
  ];

  return {
    version: 3,
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS,
    basS: Math.round(estimeS * (1 - marge)),
    hautS: Math.round(estimeS * (1 + marge)),
    confiance,
    source: options.source ?? 'effort-journal',
    hypotheses: deniveleConnu
      ? `${HYPOTHESES_FR} Dénivelé enregistré : ${effort.deniveleM} m. Il n’est pas intégré au calcul.`
      : HYPOTHESES_FR,
    hypothesesEn: deniveleConnu
      ? `${HYPOTHESES_EN} Recorded elevation: ${effort.deniveleM} m. It is not included in the calculation.`
      : HYPOTHESES_EN,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}
