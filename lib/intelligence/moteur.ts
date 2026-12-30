/**
 * RUNAX Intelligence Engine — agrège les lectures autorisées et explique les décisions.
 * Le journal reste la source des séances. Strava est exclu avant tout calcul.
 * Les huit moteurs nommés sont assemblés ici, de façon déterministe.
 * Les charges comparables suivent le contrat RUNAX SCIENTIFIC CORE.
 */

import { usageIaAutorise, type OrigineSortie, type TerrainSortie } from '@/lib/domain/sorties';
import {
  adapterDepuisIntelligence,
  envelopperScore,
  type EtatLecture,
  type LectureScientifique,
  type LecturesCanoniques,
} from '@/lib/science';
import { sourcesDe } from '@/lib/science/charge';
import type { SourcesLecture } from '@/lib/science/contrat';
import { proposerAdaptation, type PropositionAdaptation } from './adaptatif';
import { assemblerAthleteNumerique, type AthleteNumerique } from './athlete-numerique';
import { lireChargeFenetre } from './charge-interne';
import { dansFenetre, estDateIso, joursAvant } from './dates';
import { AVERTISSEMENT_NON_MEDICAL, expliquerFacteurs, type FacteurExplique } from './facteurs';
import { seancesAutorisees } from './filtres';
import { lireHub, type LectureHub } from './hub';
import { mesurerRisque, signauxNonCalcules, type SignalNonCalcule } from './mesures-risque';
import { scorePerformance, type ScorePerformance } from './performance-score';
import { selectionEffortPrediction, predireCourseIntelligence, type PredictionCourse } from './prediction-course';
import { fatigueDeclareeDuJour, indiceRecuperation, type BilanIndex, type IndiceRecuperation } from './recovery-index';
import { signauxPrudents, type SignalPrudent } from './risque';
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
  terrain?: TerrainSortie | null;
}

export interface InstantaneIntelligence {
  versions: typeof VERSIONS_MOTEURS;
  /** Jour de la lecture, à l’heure de Montréal. Toutes les fenêtres finissent ce jour-là. */
  aujourdhui: string;
  metres7: number;
  seances7: number;
  derniere: { date: string; distanceM: number } | null;
  score: ScorePerformance;
  recuperation: IndiceRecuperation;
  prediction: PredictionCourse;
  signaux: SignalPrudent[];
  /** Signaux que les données ne permettent pas de vérifier : leur absence de la liste ne rassure sur rien. */
  signauxNonCalcules: SignalNonCalcule[];
  athlete: AthleteNumerique;
  hub: LectureHub;
  adaptation: PropositionAdaptation;
  stravaExclues: number;
  charge7: number | null;
  charge28: number | null;
  charge7Etat: EtatLecture;
  charge28Etat: EtatLecture;
  charge7Connues: number;
  charge7Inconnues: number;
  charge7Sources: SourcesLecture;
  acwr: number | null;
  facteurs: FacteurExplique[];
  avertissement: typeof AVERTISSEMENT_NON_MEDICAL;
  sourcePrediction: 'test-valide' | 'journal' | 'aucune';
  allureComparable: boolean | null;
}

export interface IntelligenceEtContrat {
  instantane: InstantaneIntelligence;
  contrat: LecturesCanoniques & { score: LectureScientifique };
}

function bilansUtiles(bilans: readonly BilanIndex[], aujourdhui: string): BilanIndex[] {
  return bilans.filter((bilan) => estDateIso(bilan.date) && bilan.date <= aujourdhui);
}

export function assemblerIntelligence(entree: {
  aujourdhui: string;
  sorties: readonly SortieIntelligence[];
  accordRecuperation: boolean;
  bilans: readonly BilanIndex[];
  distanceCibleM: number | null;
  terrainVise?: TerrainSortie | null;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
  seancesManquees: number | null;
}): InstantaneIntelligence {
  const exclues = entree.sorties.filter((s) => s.date <= entree.aujourdhui && !usageIaAutorise(s.origine));
  const stravaExclues = exclues.length;
  const autorisees = entree.sorties.filter((s) => usageIaAutorise(s.origine));
  const retenues = seancesAutorisees(autorisees, entree.aujourdhui);
  const depuis7 = joursAvant(entree.aujourdhui, 7);
  const depuis28 = joursAvant(entree.aujourdhui, 28);
  const dansLesSeptJours = (s: SortieIntelligence) => dansFenetre(s.date, depuis7, entree.aujourdhui);
  const recentes = retenues.filter(dansLesSeptJours);
  const mois = retenues.filter((s) => dansFenetre(s.date, depuis28, entree.aujourdhui));
  const lecture7 = lireChargeFenetre(recentes);
  const lecture28 = lireChargeFenetre(mois);
  const charge7 = lecture7.valeur;
  const charge28 = lecture28.valeur;
  const mesures = mesurerRisque(retenues, entree.aujourdhui);
  const { chargeRecente, chargePrecedente, joursSansSeance } = mesures;
  const derniere = [...retenues].sort((a, b) => b.date.localeCompare(a.date) || b.distanceM - a.distanceM)[0] ?? null;
  const bilans = entree.accordRecuperation ? bilansUtiles(entree.bilans, entree.aujourdhui) : [];
  const fatigue = fatigueDeclareeDuJour(bilans, entree.aujourdhui, entree.accordRecuperation);
  const scoreNatif = scorePerformance(autorisees, entree.aujourdhui);
  const scoreLecture = envelopperScore(scoreNatif, entree.aujourdhui);
  const score =
    scoreLecture.etat !== 'complete' && scoreNatif.valeur !== null
      ? { ...scoreNatif, valeur: null, etat: scoreLecture.etat, confiance: 'insuffisante' as const }
      : scoreNatif;
  const { choix, conflit } = selectionEffortPrediction(
    retenues.map((s) => ({ ...s, deniveleM: s.deniveleM })),
    entree.tests,
    entree.aujourdhui,
  );
  const prediction = predireCourseIntelligence(choix?.effort ?? null, entree.distanceCibleM, entree.aujourdhui, {
    source: choix?.source,
    conflitTest: conflit,
    joursSansSeance,
    terrainVise: entree.terrainVise,
  });
  const facteursCodes = [
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...score.facteurs,
    ...(lecture7.inconnues > 0 || lecture28.inconnues > 0 ? ['charges-partielles'] : []),
    ...(prediction.facteurs ?? []),
  ];

  return {
    versions: VERSIONS_MOTEURS,
    aujourdhui: entree.aujourdhui,
    metres7: recentes.reduce((t, s) => t + s.distanceM, 0),
    seances7: recentes.length,
    derniere: derniere ? { date: derniere.date, distanceM: derniere.distanceM } : null,
    score,
    recuperation: indiceRecuperation({
      accord: entree.accordRecuperation,
      bilans,
      aujourdhui: entree.aujourdhui,
      chargeRecente,
      chargePrecedente,
    }),
    prediction,
    signaux: signauxPrudents({ ...mesures, fatigueDeclaree: fatigue }),
    signauxNonCalcules: signauxNonCalcules(retenues, entree.aujourdhui, fatigue),
    athlete: assemblerAthleteNumerique({
      aujourdhui: entree.aujourdhui,
      discipline: entree.discipline,
      objectif: entree.objectif,
      versionProfil: entree.versionProfil,
      seances: entree.sorties.map((s) => ({
        date: s.date,
        distanceM: s.distanceM,
        dureeS: s.dureeS,
        doublonDe: s.doublonDe,
        sport: s.sport,
        origine: s.origine,
      })),
      tests: entree.tests,
    }),
    hub: lireHub(
      entree.sorties.map((s) => ({
        date: s.date,
        origine: s.origine,
        doublonDe: s.doublonDe,
        distanceM: s.distanceM,
        dureeS: s.dureeS,
      })),
      entree.aujourdhui,
    ),
    adaptation: proposerAdaptation({
      seancesManquees: entree.seancesManquees,
      chargeRecente,
      chargePrecedente,
      fatigueDeclaree: fatigue,
      joursSansSeance,
      niveau: score.niveau,
    }),
    stravaExclues,
    charge7,
    charge28,
    charge7Etat: lecture7.etat,
    charge28Etat: lecture28.etat,
    charge7Connues: lecture7.connues,
    charge7Inconnues: lecture7.inconnues,
    charge7Sources: sourcesDe(
      recentes,
      exclues.filter(dansLesSeptJours).length,
      autorisees.filter((s) => s.doublonDe !== null && dansLesSeptJours(s)).length,
    ),
    // Les sommes enregistrées restent visibles, même quand le rapport n’est pas calculable.
    acwr: mesures.acwr,
    facteurs: expliquerFacteurs([...new Set(facteursCodes)]),
    avertissement: AVERTISSEMENT_NON_MEDICAL,
    sourcePrediction: choix?.source === 'test-valide' ? 'test-valide' : choix ? 'journal' : 'aucune',
    allureComparable: mesures.allureRalentie,
  };
}

/**
 * Assemble l’instantané historique et la lecture contrat.
 * `charge7` expose la somme connue ; les comparaisons n’utilisent que l’état `complete`.
 */
export function assemblerIntelligenceEtContrat(
  entree: Parameters<typeof assemblerIntelligence>[0],
): IntelligenceEtContrat {
  const instantane = assemblerIntelligence(entree);
  const lectures = adapterDepuisIntelligence(entree.sorties, entree.aujourdhui);
  return {
    instantane,
    contrat: {
      ...lectures,
      score: envelopperScore(instantane.score, entree.aujourdhui),
    },
  };
}
