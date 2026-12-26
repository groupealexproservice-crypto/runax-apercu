/**
 * BENEX Adaptive Training Engine — propositions, jamais d'application automatique.
 * Une hausse de charge injustifiée est refusée. L'athlète (ou le coach) décide.
 *
 * L’interface nommée de l’équipe A reste distincte : le plan affiché est un exemple,
 * aucune séance n’est modifiée toute seule.
 */

import type { FicheMoteur } from './contrat';

export interface PropositionAdaptation {
  version: 1;
  code: 'aucune' | 'alleger' | 'recuperer' | 'reprendre';
  texte: string;
  appliquee: false;
  reversible: true;
}

export function proposerAdaptation(entree: {
  seancesManquees: number;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  fatigueDeclaree: number | null;
  joursSansSeance: number;
}): PropositionAdaptation {
  if (entree.joursSansSeance >= 10) {
    return {
      version: 1,
      code: 'reprendre',
      texte:
        'Plus de dix jours sans séance enregistrée. Une reprise progressive est proposée ; rien n’est modifié sans votre accord.',
      appliquee: false,
      reversible: true,
    };
  }
  if (entree.fatigueDeclaree !== null && entree.fatigueDeclaree >= 4) {
    return {
      version: 1,
      code: 'recuperer',
      texte: 'Une fatigue forte a été déclarée. Une journée plus légère est proposée. Ce n’est pas un avis médical.',
      appliquee: false,
      reversible: true,
    };
  }
  if (
    entree.chargeRecente !== null &&
    entree.chargePrecedente !== null &&
    entree.chargePrecedente > 0 &&
    entree.chargeRecente > entree.chargePrecedente * 1.3
  ) {
    return {
      version: 1,
      code: 'alleger',
      texte:
        'La charge récente dépasse de plus de 30 % la période d’avant. Un allègement est proposé, sans hausse automatique.',
      appliquee: false,
      reversible: true,
    };
  }
  if (entree.seancesManquees >= 2) {
    return {
      version: 1,
      code: 'alleger',
      texte: 'Plusieurs séances prévues n’ont pas de sortie correspondante. Le volume suivant n’est pas augmenté.',
      appliquee: false,
      reversible: true,
    };
  }
  return {
    version: 1,
    code: 'aucune',
    texte: 'Aucune adaptation n’est proposée à partir des données actuelles.',
    appliquee: false,
    reversible: true,
  };
}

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
