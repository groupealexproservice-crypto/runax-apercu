/**
 * Programmation adaptative. Le générateur actuel produit un exemple, pas un programme qui se modifie tout seul.
 */

import type { FicheMoteur } from './contrat';

export interface EntrainementAdaptatif extends FicheMoteur {
  id: 'adaptive-training';
  planExemple: true;
  seanceModifiee: false;
  semaineReplanifiee: false;
  raison: string;
}

export function entrainementAdaptatif(): EntrainementAdaptatif {
  return {
    id: 'adaptive-training',
    version: 1,
    etat: 'non_construit',
    termine: false,
    planExemple: true,
    seanceModifiee: false,
    semaineReplanifiee: false,
    raison: 'Le plan affiché reste un exemple. Aucune replanification automatique n’est construite.',
  };
}
