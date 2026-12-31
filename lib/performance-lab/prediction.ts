/**
 * Prédiction chronométrique à partir d’un effort déjà couru.
 * Réutilise Riegel. Le résultat est une estimation, avec fourchette et confiance.
 */

import { predireRiegel } from '@/lib/domain/riegel';
import { methodeParId } from './methodes';

export type ConfiancePrediction = 'insuffisante' | 'moyenne' | 'elevee';

export interface EffortSource {
  distanceM: number;
  dureeS: number;
  date: string;
  deniveleM?: number | null;
}

export interface PredictionCourse {
  methodeId: 'riegel-1981';
  distanceCibleM: number | null;
  estimeS: number | null;
  basS: number | null;
  hautS: number | null;
  confiance: ConfiancePrediction;
  hypotheses: string;
  nature: 'estimation';
}

function joursEntre(debut: string, fin: string): number | null {
  const a = Date.parse(`${debut}T00:00:00.000Z`);
  const b = Date.parse(`${fin}T00:00:00.000Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

/** Fourchette documentée : 3 % si les distances sont proches, 6 % sinon. */
export function margePrediction(distanceSourceM: number, distanceCibleM: number): number {
  const rapport = distanceCibleM / distanceSourceM;
  return rapport >= 0.5 && rapport <= 2 ? 0.03 : 0.06;
}

export function predireCourse(
  effort: EffortSource | null,
  distanceCibleM: number | null,
  aujourdhui: string,
): PredictionCourse {
  const methode = methodeParId('riegel-1981');
  const hypotheses = methode?.hypotheses ?? 'Forme et conditions comparables.';
  const vide: PredictionCourse = {
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS: null,
    basS: null,
    hautS: null,
    confiance: 'insuffisante',
    hypotheses,
    nature: 'estimation',
  };
  if (!effort || effort.distanceM <= 0 || effort.dureeS <= 0 || distanceCibleM === null || distanceCibleM <= 0) {
    return vide;
  }
  const estimeS = Math.round(predireRiegel(effort.dureeS, effort.distanceM / 1000, distanceCibleM / 1000));
  const marge = margePrediction(effort.distanceM, distanceCibleM);
  const age = joursEntre(effort.date, aujourdhui);
  const rapport = distanceCibleM / effort.distanceM;
  const deniveleConnu = effort.deniveleM !== null && effort.deniveleM !== undefined;
  const denivelePositif = deniveleConnu && (effort.deniveleM ?? 0) > 0;
  const confianceBrute: ConfiancePrediction =
    age !== null && age >= 0 && age <= 90 && rapport >= 0.7 && rapport <= 1.5 ? 'elevee' : 'moyenne';
  // Un dénivelé absent n’est pas un parcours plat. Un dénivelé enregistré n’entre pas dans Riegel.
  const confiance: ConfiancePrediction =
    (!deniveleConnu || denivelePositif) && confianceBrute === 'elevee' ? 'moyenne' : confianceBrute;
  return {
    methodeId: 'riegel-1981',
    distanceCibleM,
    estimeS,
    basS: Math.round(estimeS * (1 - marge)),
    hautS: Math.round(estimeS * (1 + marge)),
    confiance,
    hypotheses: denivelePositif
      ? `${hypotheses} Dénivelé enregistré : ${effort.deniveleM} m. Il n’est pas intégré au calcul.`
      : deniveleConnu
        ? hypotheses
        : `${hypotheses} Dénivelé indisponible : il n’est pas traité comme un parcours plat.`,
    nature: 'estimation',
  };
}
