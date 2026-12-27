/**
 * Adaptateur historique du Lab : une seule méthode versionnée pour les deux lectures,
 * sans inventer les jours sans séance quand l’appelant ne les fournit pas.
 */
import {
  margePrediction as margeCanonique,
  predireCourseIntelligence,
  type EffortSource,
  type PredictionCourse,
  type OptionsPrediction,
} from '@/lib/intelligence/prediction-course';

export type { ConfiancePrediction, EffortSource, PredictionCourse } from '@/lib/intelligence/prediction-course';

export function margePrediction(
  distanceSourceM: number,
  distanceCibleM: number,
  ageJours: number | null = null,
): number {
  return margeCanonique(distanceSourceM, distanceCibleM, ageJours);
}

export function predireCourse(
  effort: EffortSource | null,
  distanceCibleM: number | null,
  aujourdhui: string,
  options: OptionsPrediction = {},
): PredictionCourse {
  return predireCourseIntelligence(effort, distanceCibleM, aujourdhui, options);
}
