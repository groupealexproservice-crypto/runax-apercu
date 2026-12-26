/**
 * Moteur central. Il agrège la qualité des lectures déjà calculées.
 * Il ne génère aucune recommandation tant que les règles de décision ne sont pas construites.
 */

import type { FicheMoteur } from './contrat';

export interface MoteurCentral extends FicheMoteur {
  id: 'intelligence';
  doublons: number;
  predictionConfiance: string;
  signaux: number;
  recommandations: readonly [];
  raison: string;
}

export function moteurCentral(entree: {
  doublons: number;
  predictionConfiance: string;
  signaux: number;
}): MoteurCentral {
  return {
    id: 'intelligence',
    version: 1,
    etat: 'incomplet',
    termine: false,
    doublons: entree.doublons,
    predictionConfiance: entree.predictionConfiance,
    signaux: entree.signaux,
    recommandations: [],
    raison: 'Agrégation seulement. Aucune recommandation n’est produite.',
  };
}
