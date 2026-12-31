/**
 * BENEX Intelligence Engine — agrège les lectures autorisées et explique les décisions.
 * Le journal reste la source des séances. Strava est exclu avant tout calcul.
 */

import { assemblerAthleteNumerique, type AthleteNumerique } from '@/lib/performance-lab/athlete-numerique';
import { lireHub, type LectureHub } from '@/lib/performance-lab/hub';
import { predireCourse, type PredictionCourse } from '@/lib/performance-lab/prediction';
import { allureRalentie, signauxPrudents, type SignalPrudent } from '@/lib/performance-lab/signaux';
import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';
import { proposerAdaptation, type PropositionAdaptation } from './adaptatif';
import { scorePerformance, type ScorePerformance } from './performance-score';
import { indiceRecuperation, type BilanIndex, type IndiceRecuperation } from './recovery-index';
import { VERSIONS_MOTEURS } from './version';

export interface SortieIntelligence {
  date: string;
  distanceM: number;
  dureeS: number;
  rpe: number | null;
  doublonDe: string | null;
  sport: string;
  origine: OrigineSortie;
  deniveleM?: number | null;
}

export interface InstantaneIntelligence {
  versions: typeof VERSIONS_MOTEURS;
  metres7: number;
  seances7: number;
  derniere: { date: string; distanceM: number } | null;
  score: ScorePerformance;
  recuperation: IndiceRecuperation;
  prediction: PredictionCourse;
  signaux: SignalPrudent[];
  athlete: AthleteNumerique;
  hub: LectureHub;
  adaptation: PropositionAdaptation;
  stravaExclues: number;
  sourcePrediction: 'test-valide' | 'journal' | 'aucune';
  allureComparable: boolean | null;
}

function joursAvant(aujourdhui: string, jours: number): string {
  const instant = Date.parse(`${aujourdhui}T00:00:00.000Z`) - jours * 86_400_000;
  return new Date(instant).toISOString().slice(0, 10);
}

export function assemblerIntelligence(entree: {
  aujourdhui: string;
  sorties: readonly SortieIntelligence[];
  accordRecuperation: boolean;
  bilans: readonly BilanIndex[];
  distanceCibleM: number | null;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
  seancesManquees: number;
}): InstantaneIntelligence {
  const lues = entree.sorties.filter((s) => s.date <= entree.aujourdhui);
  const stravaExclues = lues.filter((s) => !usageIaAutorise(s.origine)).length;
  const autorisees = lues.filter((s) => usageIaAutorise(s.origine));
  const retenues = autorisees.filter((s) => s.doublonDe === null && s.sport === 'course');
  const depuis7 = joursAvant(entree.aujourdhui, 7);
  const depuis14 = joursAvant(entree.aujourdhui, 14);
  const recentes = retenues.filter((s) => s.date > depuis7 && s.date <= entree.aujourdhui);
  const precedentes = retenues.filter((s) => s.date > depuis14 && s.date <= depuis7);
  const charge = (liste: typeof retenues) => {
    if (liste.length === 0) return null;
    let total = 0;
    for (const seance of liste) {
      if (seance.rpe === null) return null;
      total += seance.rpe;
    }
    return total;
  };
  const dates = retenues.map((s) => s.date).sort();
  const derniere = [...retenues].sort((a, b) => b.date.localeCompare(a.date) || b.distanceM - a.distanceM)[0] ?? null;
  const joursJournal =
    dates[0] === undefined
      ? null
      : Math.round(
          (Date.parse(`${entree.aujourdhui}T00:00:00.000Z`) - Date.parse(`${dates[0]}T00:00:00.000Z`)) / 86_400_000,
        ) + 1;
  const dernierJour = dates.at(-1);
  const joursSansSeance =
    dernierJour === undefined
      ? null
      : Math.round(
          (Date.parse(`${entree.aujourdhui}T00:00:00.000Z`) - Date.parse(`${dernierJour}T00:00:00.000Z`)) / 86_400_000,
        );
  const bilansConnus = entree.bilans.filter((bilan) => bilan.date <= entree.aujourdhui);
  const fatigue = entree.accordRecuperation
    ? ([...bilansConnus].sort((a, b) => b.date.localeCompare(a.date))[0]?.fatigue ?? null)
    : null;
  const testValide = [...entree.tests]
    .filter((t) => t.valideHumain && t.distanceM > 0 && t.dureeS > 0 && t.date <= entree.aujourdhui)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const effort = testValide
    ? { distanceM: testValide.distanceM, dureeS: testValide.dureeS, date: testValide.date, deniveleM: null }
    : derniere
      ? {
          distanceM: derniere.distanceM,
          dureeS: derniere.dureeS,
          date: derniere.date,
          deniveleM: derniere.deniveleM,
        }
      : null;

  return {
    versions: VERSIONS_MOTEURS,
    metres7: recentes.reduce((t, s) => t + s.distanceM, 0),
    seances7: recentes.length,
    derniere: derniere ? { date: derniere.date, distanceM: derniere.distanceM } : null,
    score: scorePerformance(autorisees, entree.aujourdhui),
    recuperation: indiceRecuperation({
      accord: entree.accordRecuperation,
      bilans: entree.accordRecuperation ? bilansConnus : [],
      aujourdhui: entree.aujourdhui,
      chargeRecente: charge(recentes),
      chargePrecedente: charge(precedentes),
    }),
    prediction: predireCourse(effort, entree.distanceCibleM, entree.aujourdhui),
    signaux: signauxPrudents({
      chargeRecente: charge(recentes),
      chargePrecedente: charge(precedentes),
      seancesRpeEleve: recentes.filter((s) => s.rpe !== null && s.rpe >= 8).length,
      fatigueDeclaree: fatigue,
      joursJournal,
      allureRalentie: allureRalentie(retenues, entree.aujourdhui),
    }),
    athlete: assemblerAthleteNumerique({
      discipline: entree.discipline,
      objectif: entree.objectif,
      versionProfil: entree.versionProfil,
      seances: autorisees.map((s) => ({ distanceM: s.distanceM, doublonDe: s.doublonDe })),
      tests: entree.tests,
      aujourdhui: entree.aujourdhui,
    }),
    hub: lireHub(autorisees.map((s) => ({ origine: s.origine, doublonDe: s.doublonDe }))),
    adaptation: proposerAdaptation({
      seancesManquees: entree.seancesManquees,
      chargeRecente: charge(recentes),
      chargePrecedente: charge(precedentes),
      fatigueDeclaree: fatigue,
      joursSansSeance,
    }),
    stravaExclues,
    sourcePrediction: testValide ? 'test-valide' : effort ? 'journal' : 'aucune',
    allureComparable: allureRalentie(retenues, entree.aujourdhui),
  };
}
