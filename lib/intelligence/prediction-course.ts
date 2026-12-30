/**
 * RUNAX Race Predictor — estimation chronométrique, version 6.
 * Formule de Riegel (1981) : T2 = T1 × (D2 / D1)^1,06.
 * Un test validé est préféré. Un effort trop court ou d’allure invraisemblable est refusé.
 * Un effort ancien élargit la fourchette illustrative, sans prétendre mesurer la forme actuelle.
 * Le résultat est une estimation, jamais un chrono promis.
 *
 * Version 4 : chaque baisse de confiance donne sa raison. Les nombres et les niveaux de confiance n’ont pas changé.
 * Version 5 : le groupe de tests contradictoire de rang maximal est écarté, avec raison visible.
 * Version 6 : sans effort utilisable, le motif dit qu’il manque, et non plus la méthode d’un calcul qui n’a pas eu lieu.
 * Entre deux courses égales dont une seule a du dénivelé, l’ordre du journal ne décide plus (`seancesAutorisees`).
 * Un effort et une course visée de terrains connus et différents baissent la confiance ; le temps ne change pas.
 */

import { predireRiegel } from '@/lib/domain/riegel';
import type { TerrainSortie } from '@/lib/domain/sorties';
import { selectionDernierTest, PROTOCOLE_VITESSE_CRITIQUE, type ConflitTest } from '@/lib/performance-lab/essais';
import { joursEntre } from './dates';
import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { estOrigineStrava } from './filtres';

export type ConfiancePrediction = 'insuffisante' | 'moyenne' | 'elevee';

export interface OptionsPrediction {
  source?: 'test-valide' | 'effort-journal';
  joursSansSeance?: number | null;
  conflitTest?: ConflitTest | null;
  terrainVise?: TerrainSortie | null;
}

export interface EffortSource {
  distanceM: number;
  dureeS: number;
  date: string;
  origine?: string;
  doublonDe?: string | null;
  sport?: string;
  deniveleM?: number | null;
  terrain?: TerrainSortie | null;
}

export interface TestCourse {
  protocole: string;
  date: string;
  distanceM: number;
  dureeS: number;
  valideHumain: boolean;
}

export interface PredictionCourse {
  version: 6;
  conflitTest?: ConflitTest;
  methodeId: 'riegel-1981';
  distanceCibleM: number | null;
  estimeS: number | null;
  basS: number | null;
  hautS: number | null;
  confiance: ConfiancePrediction;
  source: 'test-valide' | 'effort-journal' | null;
  /** Effort dont part l’estimation, et demi-largeur de la fourchette (0,03 pour 3 %). Absents sans estimation. */
  effort: { distanceM: number; dureeS: number; date: string; deniveleM?: number; terrain?: TerrainSortie } | null;
  /** Terrain noté de la course visée. Absent s’il est inconnu, ou sans estimation. */
  terrainVise?: TerrainSortie;
  marge: number | null;
  hypotheses: string;
  hypothesesEn: string;
  facteurs: string[];
  explications: FacteurExplique[];
  nature: 'estimation';
  diagnostic: false;
}

/** Codes qui expliquent le calcul sans baisser la confiance. */
const SANS_EFFET = ['prediction-riegel', 'test-valide-prefere', 'tests-contradictoires'];

/** Pourquoi la confiance baisse. Vide quand elle est élevée, ou sans estimation. */
export function raisonsConfiance(prediction: Pick<PredictionCourse, 'estimeS' | 'explications'>): FacteurExplique[] {
  if (prediction.estimeS === null) return [];
  return prediction.explications.filter((raison) => !SANS_EFFET.includes(raison.code));
}

export const DISTANCE_MIN_PREDICTION_M = 1500;
export const ALLURE_MIN_S_KM = 150;
export const ALLURE_MAX_S_KM = 720;

const HYPOTHESES_FR =
  'Forme et conditions comparables. Distance source et cible strictement positives. Fourchette illustrative, pas un intervalle statistique.';
const HYPOTHESES_EN =
  'Comparable fitness and conditions. Source and target distances strictly positive. Illustrative range, not a statistical interval.';
const DENIVELE_FR = 'L’effort source a du dénivelé. Il n’est pas intégré au calcul.';
const DENIVELE_EN = 'The source effort has elevation. It is not included in the calculation.';

/** Fourchette documentée : 3 % si les distances sont proches, 6 % sinon, 8 % si l’effort a plus de 90 jours. */
export function margePrediction(distanceSourceM: number, distanceCibleM: number, ageJours: number | null): number {
  if (ageJours !== null && ageJours > 90) return 0.08;
  const rapport = distanceCibleM / distanceSourceM;
  return rapport >= 0.5 && rapport <= 2 ? 0.03 : 0.06;
}

export function allureSKm(distanceM: number, dureeS: number): number | null {
  if (!Number.isFinite(distanceM) || !Number.isFinite(dureeS) || distanceM <= 0 || dureeS <= 0) return null;
  const allure = dureeS / (distanceM / 1000);
  return Number.isFinite(allure) ? allure : null;
}

/** Motif commun au choix d’un effort et à la lecture directe. */
function effortInvalide(effort: EffortSource, aujourdhui: string): string | null {
  if (estOrigineStrava(effort.origine)) return 'strava-exclu';
  if (effort.doublonDe !== undefined && effort.doublonDe !== null) return 'doublon-ignore';
  if (effort.sport !== undefined && effort.sport !== 'course') return 'effort-absent';
  const age = joursEntre(effort.date, aujourdhui);
  if (age === null || age < 0) return 'effort-absent';
  if (effort.distanceM < DISTANCE_MIN_PREDICTION_M || effort.dureeS <= 0) return 'effort-trop-court';
  const allure = allureSKm(effort.distanceM, effort.dureeS);
  if (allure === null || allure < ALLURE_MIN_S_KM || allure > ALLURE_MAX_S_KM) return 'allure-invraisemblable';
  return null;
}

export function effortPredictionValide(effort: EffortSource, aujourdhui: string): boolean {
  return effortInvalide(effort, aujourdhui) === null;
}

function equivalent10k(effort: EffortSource): number {
  return predireRiegel(effort.dureeS, effort.distanceM / 1000, 10);
}

type ChoixEffort = { effort: EffortSource; source: 'test-valide' | 'effort-journal' };

export function selectionEffortPrediction(
  efforts: readonly EffortSource[],
  tests: readonly TestCourse[],
  aujourdhui: string,
): { choix: ChoixEffort | null; conflit: ConflitTest | null } {
  const { test, conflit } = selectionDernierTest(
    tests.filter(
      (t) =>
        t.valideHumain &&
        // Trois essais à fond le même jour : deux sont courus sur la fatigue du précédent, Riegel suppose un effort reposé.
        t.protocole !== PROTOCOLE_VITESSE_CRITIQUE &&
        t.date <= aujourdhui &&
        effortPredictionValide({ distanceM: t.distanceM, dureeS: t.dureeS, date: t.date }, aujourdhui),
    ),
  );
  if (test) {
    return {
      choix: { effort: { distanceM: test.distanceM, dureeS: test.dureeS, date: test.date }, source: 'test-valide' },
      conflit,
    };
  }
  // Chercher seulement le premier élément du tri historique, sans construire ni trier la liste.
  // La clé Riegel est calculée une fois par effort admissible ; une égalité complète conserve
  // le premier effort du journal, comme le tri stable (équivalent 10 km puis date décroissante).
  let meilleur: { effort: EffortSource; equivalent: number } | null = null;
  for (const effort of efforts) {
    if (!effortPredictionValide(effort, aujourdhui)) continue;
    const equivalent = equivalent10k(effort);
    if (
      meilleur === null ||
      (equivalent - meilleur.equivalent || meilleur.effort.date.localeCompare(effort.date)) < 0
    ) {
      meilleur = { effort, equivalent };
    }
  }
  return { choix: meilleur ? { effort: meilleur.effort, source: 'effort-journal' } : null, conflit };
}

export function choisirEffortPrediction(
  efforts: readonly EffortSource[],
  tests: readonly TestCourse[],
  aujourdhui: string,
): ChoixEffort | null {
  return selectionEffortPrediction(efforts, tests, aujourdhui).choix;
}

function vide(distanceCibleM: number | null, facteurs: string[], conflitTest?: ConflitTest | null): PredictionCourse {
  const codes = conflitTest ? [...facteurs, 'tests-contradictoires'] : facteurs;
  return {
    ...(conflitTest ? { conflitTest } : {}),
    version: 6,
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS: null,
    basS: null,
    hautS: null,
    confiance: 'insuffisante',
    source: null,
    effort: null,
    marge: null,
    hypotheses: HYPOTHESES_FR,
    hypothesesEn: HYPOTHESES_EN,
    facteurs: codes,
    explications: expliquerFacteurs(codes),
    nature: 'estimation',
    diagnostic: false,
  };
}

export function predireCourseIntelligence(
  effort: EffortSource | null,
  distanceCibleM: number | null,
  aujourdhui: string,
  options: OptionsPrediction = {},
): PredictionCourse {
  if (distanceCibleM === null || !Number.isFinite(distanceCibleM) || distanceCibleM <= 0) {
    return vide(distanceCibleM, ['cible-absente'], options.conflitTest);
  }
  if (!effort) return vide(distanceCibleM, ['effort-absent'], options.conflitTest);
  const motifInvalide = effortInvalide(effort, aujourdhui);
  if (motifInvalide !== null) return vide(distanceCibleM, [motifInvalide], options.conflitTest);

  const cibleKm = distanceCibleM / 1000;
  if (cibleKm <= 0) return vide(distanceCibleM, ['cible-absente'], options.conflitTest);
  const estimeS = Math.round(predireRiegel(effort.dureeS, effort.distanceM / 1000, cibleKm));
  const age = joursEntre(effort.date, aujourdhui);
  const marge = margePrediction(effort.distanceM, distanceCibleM, age);
  const basS = Math.round(estimeS * (1 - marge));
  const hautS = Math.round(estimeS * (1 + marge));
  if (![estimeS, basS, hautS].every((valeur) => Number.isSafeInteger(valeur) && valeur > 0)) {
    return vide(distanceCibleM, ['cible-absente'], options.conflitTest);
  }
  const jours = options.joursSansSeance ?? null;
  const joursConnus = jours !== null && Number.isInteger(jours) && jours >= 0;
  const { deniveleM } = effort;
  const deniveleConnu = deniveleM !== null && deniveleM !== undefined && Number.isFinite(deniveleM) && deniveleM > 0;
  const terrain = effort.terrain ?? null;
  const terrainVise = options.terrainVise ?? null;
  const rapport = distanceCibleM / effort.distanceM;
  // Une condition qui baisse la confiance porte toujours un code : aucune baisse muette.
  const baisses = [
    ...(age !== null && age > 90 ? ['effort-ancien'] : []),
    ...(rapport < 0.7 || rapport > 1.5 ? ['distance-eloignee'] : []),
    ...(effort.distanceM < 3000 ? ['effort-moins-de-3km'] : []),
    ...(deniveleConnu ? ['effort-avec-denivele'] : []),
    ...(terrain !== null && terrainVise !== null && terrain !== terrainVise ? ['terrain-different'] : []),
    ...(joursConnus ? [] : ['interruption-inconnue']),
    ...(joursConnus && jours >= 10 ? ['reprise-confiance-baisse'] : []),
  ];
  const confiance: ConfiancePrediction = baisses.length === 0 ? 'elevee' : 'moyenne';
  const facteurs = [
    'prediction-riegel',
    ...(options.source === 'test-valide' ? ['test-valide-prefere'] : []),
    ...baisses,
    ...(options.conflitTest ? ['tests-contradictoires'] : []),
  ];

  return {
    ...(options.conflitTest ? { conflitTest: options.conflitTest } : {}),
    version: 6,
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS,
    basS,
    hautS,
    confiance,
    source: options.source ?? 'effort-journal',
    effort: {
      distanceM: effort.distanceM,
      dureeS: effort.dureeS,
      date: effort.date,
      ...(deniveleConnu ? { deniveleM } : {}),
      ...(terrain === null ? {} : { terrain }),
    },
    ...(terrainVise === null ? {} : { terrainVise }),
    marge,
    // Le dénivelé est observé, l'hypothèse ne l'est pas : le nombre est rendu avec l'effort.
    hypotheses: deniveleConnu ? `${HYPOTHESES_FR} ${DENIVELE_FR}` : HYPOTHESES_FR,
    hypothesesEn: deniveleConnu ? `${HYPOTHESES_EN} ${DENIVELE_EN}` : HYPOTHESES_EN,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}
