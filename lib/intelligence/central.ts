/**
 * Moteur central. Il agrège les lectures et explique une proposition.
 * Il n’applique rien. Les sorties Strava n’entrent pas dans le calcul.
 */

import type { FicheMoteur } from './contrat';

export interface MoteurCentral extends FicheMoteur {
  id: 'intelligence';
  doublons: number;
  predictionConfiance: string;
  signaux: number;
  stravaExclues: number;
  recommandations: readonly string[];
  raison: string;
}

export function moteurCentral(entree: {
  doublons: number;
  predictionConfiance: string;
  signaux: number;
  stravaExclues: number;
  proposition: string | null;
}): MoteurCentral {
  const recommandations = entree.proposition ? [entree.proposition] : [];
  return {
    id: 'intelligence',
    version: 1,
    etat: 'incomplet',
    termine: false,
    doublons: entree.doublons,
    predictionConfiance: entree.predictionConfiance,
    signaux: entree.signaux,
    stravaExclues: entree.stravaExclues,
    recommandations,
    raison: recommandations.length
      ? 'La proposition vient des règles écrites. Elle n’est pas appliquée.'
      : 'Agrégation des lectures. Aucune proposition avec les données actuelles.',
  };
}
