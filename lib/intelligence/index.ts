/** Huit moteurs propriétaires, plus le coach déterministe. */
export {
  assemblerIntelligence,
  assemblerIntelligenceEtContrat,
  type InstantaneIntelligence,
  type IntelligenceEtContrat,
  type SortieIntelligence,
} from './moteur';
export { scorePerformance, PONDERATION_SCORE, type ScorePerformance } from './performance-score';
export { indiceRecuperation, type IndiceRecuperation } from './recovery-index';
export { proposerAdaptation, type PropositionAdaptation } from './adaptatif';
export { assemblerAthleteNumerique, type AthleteNumerique } from './athlete-numerique';
export { predireCourseIntelligence, choisirEffortPrediction, type PredictionCourse } from './prediction-course';
export { signauxPrudents, type SignalPrudent } from './risque';
export { lireHub, type LectureHub } from './hub';
export { repondreCoach, intentionDe, fournisseurCoach } from './coach';
export { VERSIONS_MOTEURS } from './version';
export { AVERTISSEMENT_NON_MEDICAL } from './facteurs';
