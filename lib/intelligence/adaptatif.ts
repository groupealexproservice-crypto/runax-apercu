/**
 * BENEX Adaptive Training Engine — propositions, jamais d'application automatique.
 * Une hausse de charge injustifiée est refusée. L'athlète (ou le coach) décide.
 * `proposerAdaptation` est la lecture de la PR #24. `entrainementAdaptatif` reprend la même règle
 * dans le contrat des huit moteurs, sans appliquer la proposition.
 */

import type { FicheMoteur } from './contrat';

export interface PropositionAdaptation {
  version: 1;
  code: 'aucune' | 'alleger' | 'recuperer' | 'reprendre';
  texte: string;
  appliquee: false;
  reversible: true;
}

export interface EntrainementAdaptatif extends FicheMoteur {
  id: 'adaptive-training';
  code: PropositionAdaptation['code'];
  texte: string;
  planExemple: true;
  seanceModifiee: false;
  semaineReplanifiee: false;
  appliquee: false;
  raison: string;
}

export function proposerAdaptation(entree: {
  seancesManquees: number;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  fatigueDeclaree: number | null;
  joursSansSeance: number | null;
}): PropositionAdaptation {
  if (entree.joursSansSeance !== null && entree.joursSansSeance >= 10) {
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

/** Une séance prévue avant aujourd’hui, sans sortie autorisée le même jour, compte comme manquée. */
export function compterSeancesManquees(
  prevus: readonly { date: string }[],
  datesJournal: readonly string[],
  aujourdhui: string,
): number {
  const faites = new Set(datesJournal);
  return prevus.filter((prevu) => prevu.date < aujourdhui && !faites.has(prevu.date)).length;
}

export function entrainementAdaptatif(entree: {
  chargeRecente: number | null;
  chargePrecedente: number | null;
  fatigueDeclaree: number | null;
  joursSansSeance: number | null;
  seancesManquees: number;
}): EntrainementAdaptatif {
  const proposition = proposerAdaptation({
    seancesManquees: entree.seancesManquees,
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    fatigueDeclaree: entree.fatigueDeclaree,
    joursSansSeance: entree.joursSansSeance,
  });
  return {
    id: 'adaptive-training',
    version: 1,
    etat: 'incomplet',
    termine: false,
    code: proposition.code,
    texte: proposition.texte,
    planExemple: true,
    seanceModifiee: false,
    semaineReplanifiee: false,
    appliquee: false,
    raison: 'Proposition seulement. Le plan enregistré reste un exemple tant qu’un humain ne l’a pas validé.',
  };
}
