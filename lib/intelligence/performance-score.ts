/**
 * BENEX Performance Score — indice de progression, version 1.
 *
 * Pondération documentée (choix d'ingénierie, pas une vérité scientifique) :
 * - régularité 25 % : séances de course des 28 derniers jours, plafond 12 ;
 * - progression 20 % : volume des 14 derniers jours contre les 14 d'avant, borné ;
 * - performance 20 % : un effort récent d'au moins 3 km existe ;
 * - endurance 15 % : une sortie d'au moins 15 km dans les 28 jours ;
 * - qualité 10 % : part des séances avec un effort ressenti ;
 * - tolérance 10 % : pas de hausse de charge de plus de 30 % d'une semaine à l'autre.
 *
 * Sans assez de journal, le score reste null. Ce n'est ni un diagnostic ni une prédiction de blessure.
 */

export const PONDERATION_SCORE = {
  regularite: 0.25,
  progression: 0.2,
  performance: 0.2,
  endurance: 0.15,
  qualite: 0.1,
  tolerance: 0.1,
} as const;

export interface SeanceScore {
  date: string;
  distanceM: number;
  rpe: number | null;
  doublonDe: string | null;
  sport: string;
}

export interface ScorePerformance {
  version: 1;
  valeur: number | null;
  confiance: 'insuffisante' | 'moyenne' | 'elevee';
  composantes: {
    regularite: number | null;
    progression: number | null;
    performance: number | null;
    endurance: number | null;
    qualite: number | null;
    tolerance: number | null;
  };
  ponderation: typeof PONDERATION_SCORE;
  nature: 'estimation';
}

function joursAvant(aujourdhui: string, jours: number): string {
  const instant = Date.parse(`${aujourdhui}T00:00:00.000Z`) - jours * 86_400_000;
  return new Date(instant).toISOString().slice(0, 10);
}

function borner(valeur: number): number {
  return Math.max(0, Math.min(1, valeur));
}

export function scorePerformance(seances: readonly SeanceScore[], aujourdhui: string): ScorePerformance {
  const retenues = seances.filter((s) => s.doublonDe === null && s.sport === 'course');
  const depuis28 = joursAvant(aujourdhui, 28);
  const depuis14 = joursAvant(aujourdhui, 14);
  const recentes = retenues.filter((s) => s.date > depuis28 && s.date <= aujourdhui);
  const quinzaine = retenues.filter((s) => s.date > depuis14 && s.date <= aujourdhui);
  const precedente = retenues.filter((s) => s.date > joursAvant(aujourdhui, 28) && s.date <= depuis14);
  const vide: ScorePerformance = {
    version: 1,
    valeur: null,
    confiance: 'insuffisante',
    composantes: {
      regularite: null,
      progression: null,
      performance: null,
      endurance: null,
      qualite: null,
      tolerance: null,
    },
    ponderation: PONDERATION_SCORE,
    nature: 'estimation',
  };
  if (recentes.length < 3) return vide;

  const regularite = borner(recentes.length / 12);
  const metresRecents = quinzaine.reduce((t, s) => t + s.distanceM, 0);
  const metresAvant = precedente.reduce((t, s) => t + s.distanceM, 0);
  // Sans volume sur les 14 jours d’avant, la progression n’a pas de base de comparaison.
  const progression = metresAvant <= 0 ? null : borner(0.5 + (metresRecents - metresAvant) / (2 * metresAvant));
  const performance = recentes.some((s) => s.distanceM >= 3000) ? 1 : 0.3;
  const endurance = recentes.some((s) => s.distanceM >= 15_000) ? 1 : 0.4;
  const avecRpe = recentes.filter((s) => s.rpe !== null).length;
  const qualite = borner(avecRpe / recentes.length);
  // Un RPE absent n’est pas une charge nulle : la tolérance reste inconnue.
  const chargeConnue = (liste: typeof recentes): number | null => {
    let total = 0;
    for (const seance of liste) {
      if (seance.rpe === null) return null;
      total += seance.rpe;
    }
    return total;
  };
  const chargeRecente = chargeConnue(quinzaine);
  const chargeAvant = chargeConnue(precedente);
  const tolerance =
    precedente.length === 0 || chargeRecente === null || chargeAvant === null
      ? null
      : chargeAvant <= 0
        ? 0.7
        : chargeRecente > chargeAvant * 1.3
          ? 0.3
          : 1;

  const composantes = { regularite, progression, performance, endurance, qualite, tolerance };
  const poidsProgression = progression === null ? 0 : PONDERATION_SCORE.progression;
  const poidsTolerance = tolerance === null ? 0 : PONDERATION_SCORE.tolerance;
  const poidsConnus =
    1 - (PONDERATION_SCORE.progression - poidsProgression) - (PONDERATION_SCORE.tolerance - poidsTolerance);
  const valeur = Math.round(
    (100 *
      (regularite * PONDERATION_SCORE.regularite +
        (progression ?? 0) * poidsProgression +
        performance * PONDERATION_SCORE.performance +
        endurance * PONDERATION_SCORE.endurance +
        qualite * PONDERATION_SCORE.qualite +
        (tolerance ?? 0) * poidsTolerance)) /
      poidsConnus,
  );
  return {
    version: 1,
    valeur,
    confiance: recentes.length >= 8 ? 'elevee' : 'moyenne',
    composantes,
    ponderation: PONDERATION_SCORE,
    nature: 'estimation',
  };
}
