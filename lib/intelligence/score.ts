/**
 * Fiche du moteur de score pour le contrat des huit moteurs.
 * Le calcul reste celui de `performance-score.ts`, fusionné avec la PR #24.
 * Sans trois courses dédoublonnées sur 28 jours, le score reste nul.
 * Ce n’est ni un diagnostic ni une prédiction de blessure.
 */

import type { FicheMoteur } from './contrat';
import {
  PONDERATION_SCORE,
  scorePerformance as scoreLu,
  type ScorePerformance as ScoreLu,
  type SeanceScore,
} from './performance-score';

export { PONDERATION_SCORE };
export type { SeanceScore };

export interface ScorePerformance extends FicheMoteur {
  id: 'performance-score';
  score: number | null;
  confiance: ScoreLu['confiance'];
  composantes: ScoreLu['composantes'];
  ponderation: typeof PONDERATION_SCORE;
  nature: 'estimation';
  raison: string;
}

export function scorePerformance(seances: readonly SeanceScore[], aujourdhui: string): ScorePerformance {
  const lu = scoreLu(seances, aujourdhui);
  return {
    id: 'performance-score',
    version: 1,
    etat: lu.valeur === null ? 'insuffisant' : 'incomplet',
    termine: false,
    score: lu.valeur,
    confiance: lu.confiance,
    composantes: lu.composantes,
    ponderation: lu.ponderation,
    nature: 'estimation',
    raison:
      lu.valeur === null
        ? 'Moins de trois courses dédoublonnées sur 28 jours. Aucun score n’est inventé.'
        : 'Indice de progression sur le journal. Les tests validés et la discipline ne sont pas encore dans la pondération.',
  };
}
