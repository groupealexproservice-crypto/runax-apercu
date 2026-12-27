/**
 * Assemble les huit moteurs. Les lectures déjà vérifiées sont réutilisées.
 * Un moteur non construit rend un état explicite, jamais un résultat simulé.
 */

import type { BilanRecuperation } from '@/lib/domain/recuperation';
import { usageIaAutorise, type OrigineSortie } from '@/lib/domain/sorties';
import { assemblerAthleteNumerique, type AthleteNumerique } from '@/lib/performance-lab/athlete-numerique';
import { lireHub, type LectureHub } from '@/lib/performance-lab/hub';
import { predireCourse, type EffortSource, type PredictionCourse } from '@/lib/performance-lab/prediction';
import { passagesObjectif } from '@/lib/performance-lab/race';
import { allureRalentie, signauxPrudents, type SignalPrudent } from '@/lib/performance-lab/signaux';
import { entrainementAdaptatif, type EntrainementAdaptatif } from './adaptatif';
import { moteurCentral, type MoteurCentral } from './central';
import type { FicheMoteur } from './contrat';
import { indiceRecuperation, type IndiceRecuperation } from './recuperation';
import { scorePerformance, type ScorePerformance } from './score';

export interface AthleteMoteur extends FicheMoteur {
  id: 'digital-athlete';
  lecture: AthleteNumerique;
  absents: readonly string[];
}

export interface PredictionMoteur extends FicheMoteur {
  id: 'race-predictor';
  lecture: PredictionCourse;
  passages: ReturnType<typeof passagesObjectif>;
  absents: readonly string[];
}

export interface RisqueMoteur extends FicheMoteur {
  id: 'risk-monitor';
  signaux: SignalPrudent[];
  diagnostic: false;
}

export interface HubMoteur extends FicheMoteur {
  id: 'data-hub';
  lecture: LectureHub;
  absents: readonly string[];
}

export interface LectureIntelligence {
  version: 1;
  intelligence: MoteurCentral;
  performanceScore: ScorePerformance;
  recoveryIndex: IndiceRecuperation;
  adaptiveTraining: EntrainementAdaptatif;
  digitalAthlete: AthleteMoteur;
  racePredictor: PredictionMoteur;
  riskMonitor: RisqueMoteur;
  dataHub: HubMoteur;
}

export function assemblerIntelligence(entree: {
  aujourdhui: string;
  effort: EffortSource | null;
  sourcePrediction?: 'test-valide' | 'effort-journal';
  distanceCibleM: number | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesRpeEleve: number;
  fatigueDeclaree: number | null;
  joursJournal: number | null;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  sorties: readonly {
    date: string;
    distanceM: number;
    dureeS?: number;
    rpe: number | null;
    sport: string;
    origine: OrigineSortie;
    doublonDe: string | null;
  }[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
  bilans: readonly BilanRecuperation[];
  accordRecuperation?: boolean;
  joursSansSeance: number | null;
  seancesManquees: number;
}): LectureIntelligence {
  const utilisables = entree.sorties.filter((sortie) => usageIaAutorise(sortie.origine));
  const stravaExclues = entree.sorties.length - utilisables.length;
  const courses = utilisables.filter((sortie) => sortie.doublonDe === null && sortie.sport === 'course');
  const hub = lireHub(utilisables);
  const prediction = predireCourse(entree.effort, entree.distanceCibleM, entree.aujourdhui, {
    source: entree.sourcePrediction,
    joursSansSeance: entree.joursSansSeance,
  });
  const allureComparable = courses.every((sortie) => sortie.dureeS !== undefined)
    ? allureRalentie(
        courses.map((sortie) => ({
          date: sortie.date,
          distanceM: sortie.distanceM,
          dureeS: sortie.dureeS ?? 0,
        })),
        entree.aujourdhui,
      )
    : null;
  // Un accord explicite est nécessaire pour toute dérivée du bilan, y compris le moniteur de risque.
  const accord = entree.accordRecuperation === true;
  const fatigue = entree.fatigueDeclaree;
  const fatigueAutorisee =
    accord && fatigue !== null && Number.isInteger(fatigue) && fatigue >= 1 && fatigue <= 5 ? fatigue : null;
  const signaux = signauxPrudents({
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    seancesRpeEleve: entree.seancesRpeEleve,
    fatigueDeclaree: fatigueAutorisee,
    joursJournal: entree.joursJournal,
    allureRalentie: allureComparable,
  });
  const athlete = assemblerAthleteNumerique({
    discipline: entree.discipline,
    objectif: entree.objectif,
    versionProfil: entree.versionProfil,
    seances: utilisables,
    tests: entree.tests,
  });
  const recuperation = indiceRecuperation(entree.bilans, entree.aujourdhui, accord);
  // L’adaptation lit la fatigue déclarée brute, jamais l’indice composite ni l’indice de fatigue déclarée.
  const adaptation = entrainementAdaptatif({
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    fatigueDeclaree: fatigueAutorisee,
    joursSansSeance: entree.joursSansSeance,
    seancesManquees: entree.seancesManquees,
  });
  return {
    version: 1,
    intelligence: moteurCentral({
      doublons: hub.doublons,
      predictionConfiance: prediction.confiance,
      signaux: signaux.length,
      stravaExclues,
      proposition: adaptation.code === 'aucune' ? null : adaptation.texte,
    }),
    performanceScore: scorePerformance(utilisables, entree.aujourdhui),
    recoveryIndex: recuperation,
    adaptiveTraining: adaptation,
    digitalAthlete: {
      id: 'digital-athlete',
      version: 1,
      etat: 'incomplet',
      termine: false,
      lecture: athlete,
      absents: ['habitudes', 'contraintes', 'preferences'],
    },
    racePredictor: {
      id: 'race-predictor',
      version: 1,
      etat: prediction.estimeS === null ? 'insuffisant' : 'incomplet',
      termine: false,
      lecture: prediction,
      passages: entree.distanceCibleM === null ? null : passagesObjectif(entree.distanceCibleM, prediction.estimeS),
      absents: ['conditions-competition', 'denivele', 'physiologie'],
    },
    riskMonitor: {
      id: 'risk-monitor',
      version: 1,
      etat: 'incomplet',
      termine: false,
      signaux,
      diagnostic: false,
    },
    dataHub: {
      id: 'data-hub',
      version: 1,
      etat: 'incomplet',
      termine: false,
      lecture: hub,
      absents: ['synchronisation-montre', 'permissions-fournisseur', 'historisation-des-corrections'],
    },
  };
}
