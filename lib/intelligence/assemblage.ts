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
import { signauxPrudents, type SignalPrudent } from '@/lib/performance-lab/signaux';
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
    rpe: number | null;
    sport: string;
    origine: OrigineSortie;
    doublonDe: string | null;
  }[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
  bilans: readonly BilanRecuperation[];
  joursSansSeance: number | null;
  seancesManquees: number;
}): LectureIntelligence {
  const lues = entree.sorties.filter((sortie) => sortie.date <= entree.aujourdhui);
  const utilisables = lues.filter((sortie) => usageIaAutorise(sortie.origine));
  const stravaExclues = lues.length - utilisables.length;
  const hub = lireHub(lues);
  const prediction = predireCourse(entree.effort, entree.distanceCibleM, entree.aujourdhui);
  const signaux = signauxPrudents({
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    seancesRpeEleve: entree.seancesRpeEleve,
    fatigueDeclaree: entree.fatigueDeclaree,
    joursJournal: entree.joursJournal,
  });
  const athlete = assemblerAthleteNumerique({
    discipline: entree.discipline,
    objectif: entree.objectif,
    versionProfil: entree.versionProfil,
    seances: utilisables,
    tests: entree.tests,
    aujourdhui: entree.aujourdhui,
  });
  const recuperation = indiceRecuperation(
    entree.bilans.filter((bilan) => bilan.date <= entree.aujourdhui),
    entree.aujourdhui,
  );
  const adaptation = entrainementAdaptatif({
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    fatigueDeclaree: entree.fatigueDeclaree,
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
