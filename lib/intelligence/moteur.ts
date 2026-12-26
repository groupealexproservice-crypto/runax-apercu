/**
 * BENEX Intelligence Engine — agrège les lectures autorisées et explique les décisions.
 * Le journal reste la source des séances. Strava est exclu avant tout calcul.
 * Les huit moteurs nommés sont assemblés ici, de façon déterministe.
 */

import { chargeComparable, chargeCumulee, type ChargeCumulee } from '@/lib/domain/charge';
import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';
import { proposerAdaptation, type PropositionAdaptation } from './adaptatif';
import { assemblerAthleteNumerique, type AthleteNumerique } from './athlete-numerique';
import { monotonieFoster, rapportChargeAigueChronique } from './charge-interne';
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
  charge7Etat: ChargeCumulee['etat'];
  charge28Etat: ChargeCumulee['etat'];
  acwr: number | null;
  facteurs: FacteurExplique[];
  avertissement: typeof AVERTISSEMENT_NON_MEDICAL;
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
    const charge = chargeComparable(duJour);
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
  const lecture7 = chargeCumulee(recentes);
  const lecture28 = chargeCumulee(mois);
  const charge7 = lecture7.valeur;
  const charge28 = lecture28.valeur;
  const recenteComparable = lecture7.etat === 'complete' ? charge7 : null;
  const chargePrecedente = chargeComparable(precedentes);
  const dates = retenues.map((s) => s.date).sort();
  const derniere = [...retenues].sort((a, b) => b.date.localeCompare(a.date) || b.distanceM - a.distanceM)[0] ?? null;
  const joursJournal = dates[0] === undefined ? 0 : (joursEntre(dates[0], entree.aujourdhui) ?? 0) + 1;
  const dernierJour = dates.at(-1);
  const joursSansSeance = dernierJour === undefined ? null : joursEntre(dernierJour, entree.aujourdhui);
  const bilans = entree.accordRecuperation ? bilansUtiles(entree.bilans, entree.aujourdhui) : [];
  const fatigue = entree.accordRecuperation
    ? ([...bilans].sort((a, b) => b.date.localeCompare(a.date))[0]?.fatigue ?? null)
    : null;
  const acwr = rapportChargeAigueChronique(
    recenteComparable,
    lecture28.etat === 'complete' ? charge28 : null,
    joursJournal,
  );
  const charges7 = chargesQuotidiennes7(retenues, entree.aujourdhui);
  const monotonie = charges7 === null ? null : monotonieFoster(charges7);
  const score = scorePerformance(autorisees, entree.aujourdhui);
  const choix = choisirEffortPrediction(retenues, entree.tests, entree.aujourdhui);
  const prediction = predireCourseIntelligence(choix?.effort ?? null, entree.distanceCibleM, entree.aujourdhui, {
    source: choix?.source,
    joursSansSeance,
  });
  const facteursCodes = [
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...score.facteurs,
    ...(lecture7.inconnues > 0 || lecture28.inconnues > 0 ? ['charges-partielles'] : []),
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
      chargeRecente: recenteComparable,
      chargePrecedente,
    }),
    prediction,
    signaux: signauxPrudents({
      chargeRecente: recenteComparable,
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
      chargeRecente: recenteComparable,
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
    acwr,
    facteurs: expliquerFacteurs([...new Set(facteursCodes)]),
    avertissement: AVERTISSEMENT_NON_MEDICAL,
  };
}
