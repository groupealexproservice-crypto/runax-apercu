/**
 * BENEX Intelligence Engine — agrège les lectures autorisées et explique les décisions.
 * Le journal reste la source des séances. Strava est exclu avant tout calcul.
 * Les huit moteurs nommés sont assemblés ici, de façon déterministe.
 */

import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';
import {
  adapterDepuisIntelligence,
  envelopperScore,
  type LectureScientifique,
  type LecturesCanoniques,
} from '@/lib/science';
import { proposerAdaptation, type PropositionAdaptation } from './adaptatif';
import { assemblerAthleteNumerique, type AthleteNumerique } from './athlete-numerique';
import { chargeFenetre, monotonieFoster, rapportChargeAigueChronique } from './charge-interne';
import { dansFenetre, estDateIso, joursAvant, joursEntre } from './dates';
import { AVERTISSEMENT_NON_MEDICAL, expliquerFacteurs, type FacteurExplique } from './facteurs';
import { seancesAutorisees } from './filtres';
import { lireHub, type LectureHub } from './hub';
import { scorePerformance, type ScorePerformance } from './performance-score';
import { choisirEffortPrediction, predireCourseIntelligence, type PredictionCourse } from './prediction-course';
import { indiceRecuperation, type BilanIndex, type IndiceRecuperation } from './recovery-index';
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
  charge7: number | null;
  charge28: number | null;
  acwr: number | null;
  facteurs: FacteurExplique[];
  avertissement: typeof AVERTISSEMENT_NON_MEDICAL;
}

export interface IntelligenceEtContrat {
  instantane: InstantaneIntelligence;
  contrat: LecturesCanoniques & { score: LectureScientifique };
}

function chargesQuotidiennes7(seances: readonly SortieIntelligence[], aujourdhui: string): number[] | null {
  const charges: number[] = [];
  for (let index = 0; index < 7; index += 1) {
    const jour = joursAvant(aujourdhui, 6 - index);
    const duJour = seances.filter((s) => s.date === jour);
    if (duJour.length === 0) {
      charges.push(0);
      continue;
    }
    const charge = chargeFenetre(duJour);
    if (charge === null) return null;
    charges.push(charge);
  }
  return charges;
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
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
  seancesManquees: number | null;
}): InstantaneIntelligence {
  const stravaExclues = entree.sorties.filter((s) => !usageIaAutorise(s.origine)).length;
  const autorisees = entree.sorties.filter((s) => usageIaAutorise(s.origine));
  const retenues = seancesAutorisees(autorisees, entree.aujourdhui);
  const depuis7 = joursAvant(entree.aujourdhui, 7);
  const depuis14 = joursAvant(entree.aujourdhui, 14);
  const depuis28 = joursAvant(entree.aujourdhui, 28);
  const recentes = retenues.filter((s) => dansFenetre(s.date, depuis7, entree.aujourdhui));
  const precedentes = retenues.filter((s) => dansFenetre(s.date, depuis14, depuis7));
  const mois = retenues.filter((s) => dansFenetre(s.date, depuis28, entree.aujourdhui));
  const charge7 = chargeFenetre(recentes);
  const chargePrecedente = chargeFenetre(precedentes);
  const charge28 = chargeFenetre(mois);
  const dates = retenues.map((s) => s.date).sort();
  const derniere = [...retenues].sort((a, b) => b.date.localeCompare(a.date) || b.distanceM - a.distanceM)[0] ?? null;
  const joursJournal = dates[0] === undefined ? 0 : (joursEntre(dates[0], entree.aujourdhui) ?? 0) + 1;
  const dernierJour = dates.at(-1);
  const joursSansSeance = dernierJour === undefined ? null : joursEntre(dernierJour, entree.aujourdhui);
  const bilans = entree.accordRecuperation ? bilansUtiles(entree.bilans, entree.aujourdhui) : [];
  const fatigue = entree.accordRecuperation
    ? ([...bilans].sort((a, b) => b.date.localeCompare(a.date))[0]?.fatigue ?? null)
    : null;
  const acwr = rapportChargeAigueChronique(charge7, charge28, joursJournal);
  const charges7 = chargesQuotidiennes7(retenues, entree.aujourdhui);
  const monotonie = charges7 === null ? null : monotonieFoster(charges7);
  const scoreNatif = scorePerformance(autorisees, entree.aujourdhui);
  const scoreLecture = envelopperScore(scoreNatif, entree.aujourdhui);
  const score =
    scoreLecture.etat !== 'complete' && scoreNatif.valeur !== null
      ? { ...scoreNatif, valeur: null, confiance: 'insuffisante' as const }
      : scoreNatif;
  const choix = choisirEffortPrediction(retenues, entree.tests, entree.aujourdhui);
  const prediction = predireCourseIntelligence(choix?.effort ?? null, entree.distanceCibleM, entree.aujourdhui, {
    source: choix?.source,
    joursSansSeance,
  });
  const facteursCodes = [
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...score.facteurs,
    ...(prediction.facteurs ?? []),
  ];

  return {
    versions: VERSIONS_MOTEURS,
    metres7: recentes.reduce((t, s) => t + s.distanceM, 0),
    seances7: recentes.length,
    derniere: derniere ? { date: derniere.date, distanceM: derniere.distanceM } : null,
    score,
    recuperation: indiceRecuperation({
      accord: entree.accordRecuperation,
      bilans,
      aujourdhui: entree.aujourdhui,
      chargeRecente: charge7,
      chargePrecedente,
    }),
    prediction,
    signaux: signauxPrudents({
      chargeRecente: charge7,
      chargePrecedente,
      seancesRpeEleve: recentes.filter((s) => s.rpe !== null && s.rpe >= 8).length,
      fatigueDeclaree: fatigue,
      joursJournal,
      acwr,
      joursSansSeance,
      monotonie,
    }),
    athlete: assemblerAthleteNumerique({
      aujourdhui: entree.aujourdhui,
      discipline: entree.discipline,
      objectif: entree.objectif,
      versionProfil: entree.versionProfil,
      seances: autorisees.map((s) => ({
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
      autorisees.map((s) => ({ origine: s.origine, doublonDe: s.doublonDe, distanceM: s.distanceM, dureeS: s.dureeS })),
    ),
    adaptation: proposerAdaptation({
      seancesManquees: entree.seancesManquees,
      chargeRecente: charge7,
      chargePrecedente,
      fatigueDeclaree: fatigue,
      joursSansSeance,
      niveau: score.niveau,
    }),
    stravaExclues,
    charge7,
    charge28,
    acwr,
    facteurs: expliquerFacteurs([...new Set(facteursCodes)]),
    avertissement: AVERTISSEMENT_NON_MEDICAL,
  };
}

/**
 * Assemble l’instantané historique et la lecture contrat.
 * `charge7` et `score` de l’instantané restent ceux des moteurs actuels, sauf score chiffré incomparable.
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
