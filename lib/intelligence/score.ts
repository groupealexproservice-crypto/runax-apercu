/**
 * Indice de progression. Aucune pondération n’est documentée : aucun score n’est calculé.
 */

import type { FicheMoteur } from './contrat';

export interface ScorePerformance extends FicheMoteur {
  id: 'performance-score';
  score: null;
  ponderation: null;
  raison: string;
}

export function scorePerformance(): ScorePerformance {
  return {
    id: 'performance-score',
    version: 1,
    etat: 'non_construit',
    termine: false,
    score: null,
    ponderation: null,
    raison: 'Aucune pondération documentée. Un indice chiffré serait arbitraire.',
  };
}
