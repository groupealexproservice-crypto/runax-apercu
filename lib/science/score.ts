/**
 * Règles de contrat pour le score de performance.
 * Ce module n’assemble pas le score et ne remplace pas `scorePerformance`.
 * Une composante absente rend le score incomparable. Aucune renormalisation.
 */

import type { ScorePerformance } from '@/lib/intelligence/performance-score';
import { PONDERATION_SCORE } from '@/lib/intelligence/performance-score';
import { fenetreGlissante, type LectureScientifique, SOURCES_VIDES } from './contrat';

export const METHODE_SCORE = 'score-composantes-completes';
export const COUVERTURE_SCORE_COMPLETE = 1;

export interface CouvertureScore {
  connues: number;
  total: number;
  ratio: number;
  poidsConnu: number;
  manquantes: readonly string[];
}

export function couvertureScore(composantes: ScorePerformance['composantes']): CouvertureScore {
  const entrees = Object.entries(composantes) as [keyof typeof PONDERATION_SCORE, number | null][];
  const manquantes = entrees.filter(([, valeur]) => valeur === null).map(([nom]) => nom);
  const poidsConnu = entrees.reduce(
    (total, [nom, valeur]) => total + (valeur === null ? 0 : PONDERATION_SCORE[nom]),
    0,
  );
  return {
    connues: entrees.length - manquantes.length,
    total: entrees.length,
    ratio: (entrees.length - manquantes.length) / entrees.length,
    poidsConnu,
    manquantes,
  };
}

/**
 * Règle recommandée : le score n’est comparable que si toutes les composantes sont connues.
 * Une tolérance indisponible ne doit ni être omise, ni faire monter la confiance.
 */
export function scoreComparable(score: ScorePerformance): boolean {
  return (
    score.valeur !== null &&
    score.etat === 'complete' &&
    score.confiance !== 'insuffisante' &&
    couvertureScore(score.composantes).ratio === COUVERTURE_SCORE_COMPLETE
  );
}

export function envelopperScore(score: ScorePerformance, aujourdhui: string): LectureScientifique {
  const couverture = couvertureScore(score.composantes);
  const comparable =
    score.etat === 'complete' && score.valeur !== null && couverture.ratio === COUVERTURE_SCORE_COMPLETE;
  const etat = comparable ? 'complete' : score.etat === 'vide' ? 'vide' : 'indisponible';
  return {
    valeur: etat === 'complete' ? score.valeur : null,
    etat,
    unite: 'score',
    fenetre: fenetreGlissante(aujourdhui, 28),
    sources: SOURCES_VIDES,
    methode: METHODE_SCORE,
    provenance: { pile: 'intelligence', fonction: 'scorePerformance' },
    connues: couverture.connues,
    inconnues: couverture.total - couverture.connues,
  };
}
