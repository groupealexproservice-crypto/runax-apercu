/**
 * Fiche du moteur de score pour le contrat des huit moteurs.
 * Les composantes restent celles de `performance-score.ts`, fusionné avec la PR #24.
 * Sans trois courses dédoublonnées sur 28 jours, le score reste nul.
 * Une composante absente n’est pas renormalisée : le score comparable reste nul.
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

function composantesCompletes(composantes: ScoreLu['composantes']): boolean {
  return (
    composantes.regularite !== null &&
    composantes.progression !== null &&
    composantes.performance !== null &&
    composantes.endurance !== null &&
    composantes.qualite !== null &&
    composantes.tolerance !== null
  );
}

export function scorePerformance(seances: readonly SeanceScore[], aujourdhui: string): ScorePerformance {
  const lu = scoreLu(seances, aujourdhui);
  const comparable = lu.valeur !== null && composantesCompletes(lu.composantes);
  return {
    id: 'performance-score',
    version: 1,
    etat: comparable ? 'incomplet' : 'insuffisant',
    termine: false,
    score: comparable ? lu.valeur : null,
    confiance: comparable ? lu.confiance : 'insuffisante',
    composantes: lu.composantes,
    ponderation: lu.ponderation,
    nature: 'estimation',
    raison: comparable
      ? 'Indice de progression sur le journal. Les tests validés et la discipline ne sont pas encore dans la pondération.'
      : lu.valeur === null && composantesCompletes(lu.composantes)
        ? 'Moins de trois courses dédoublonnées sur 28 jours. Aucun score n’est inventé.'
        : 'Une composante manque. Le score n’est pas renormalisé et reste indisponible.',
  };
}
