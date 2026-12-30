/**
 * RUNAX Adaptive Training Engine — propositions, jamais d'application automatique.
 * Une hausse de charge injustifiée est refusée. L'athlète (ou le coach) décide.
 * Une reprise après interruption n'est pas une promesse médicale.
 */

import type { FicheMoteur } from './contrat';
import { joursAvant } from './dates';
import { expliquerFacteurs, type CodeFacteur, type FacteurExplique } from './facteurs';

/** Ce que les règles ont lu. Une donnée absente reste `null`, jamais zéro. */
export interface BaseAdaptation {
  joursSansSeance: number | null;
  fatigueDeclaree: number | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesManquees: number | null;
}

export interface PropositionAdaptation {
  version: 4;
  code: 'aucune' | 'alleger' | 'recuperer' | 'reprendre' | 'indisponible';
  texte: string;
  texteEn: string;
  base: BaseAdaptation;
  /** Pourquoi cette réponse : la règle qui l’emporte, ou ce qui manque pour répondre. */
  facteurs: CodeFacteur[];
  explications: FacteurExplique[];
  appliquee: false;
  reversible: true;
  diagnostic: false;
}

export function proposerAdaptation(entree: {
  seancesManquees: number | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  fatigueDeclaree: number | null;
  joursSansSeance: number | null;
  niveau?: 'indetermine' | 'debutant' | 'regulier' | 'avance';
}): PropositionAdaptation {
  const manquees =
    entree.seancesManquees !== null && Number.isFinite(entree.seancesManquees)
      ? Math.max(0, entree.seancesManquees)
      : null;
  const jours =
    entree.joursSansSeance !== null && Number.isFinite(entree.joursSansSeance)
      ? Math.max(0, entree.joursSansSeance)
      : null;
  const fatigue =
    entree.fatigueDeclaree !== null && Number.isFinite(entree.fatigueDeclaree) ? entree.fatigueDeclaree : null;
  const base: BaseAdaptation = {
    joursSansSeance: jours,
    fatigueDeclaree: fatigue,
    chargeRecente: entree.chargeRecente,
    chargePrecedente: entree.chargePrecedente,
    seancesManquees: manquees,
  };
  const proposition = (
    code: PropositionAdaptation['code'],
    facteurs: CodeFacteur[],
    texte: string,
    texteEn: string,
  ): PropositionAdaptation => ({
    version: 4,
    code,
    texte,
    texteEn,
    base,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    appliquee: false,
    reversible: true,
    diagnostic: false,
  });

  if (jours !== null && jours >= 10) {
    return proposition(
      'reprendre',
      ['reprise-apres-interruption'],
      'Dix jours ou plus sans séance enregistrée. Une reprise progressive est proposée ; rien n’est modifié sans votre accord. Ce n’est pas un avis médical ni une promesse de retour à la charge d’avant.',
      'Ten days or more without a logged session. A gradual return is proposed; nothing changes without your agreement. This is not medical advice and not a promise to regain previous load.',
    );
  }
  if (fatigue !== null && fatigue >= 4) {
    return proposition(
      'recuperer',
      ['fatigue-declaree-forte'],
      'Une fatigue forte a été déclarée. Une journée plus légère est proposée. Ce n’est pas un avis médical.',
      'High fatigue was reported. A lighter day is proposed. This is not medical advice.',
    );
  }
  if (
    entree.chargeRecente !== null &&
    entree.chargePrecedente !== null &&
    entree.chargePrecedente > 0 &&
    entree.chargeRecente > entree.chargePrecedente * 1.3
  ) {
    const debutant = entree.niveau === 'debutant';
    return proposition(
      'alleger',
      ['charge-hausse'],
      debutant
        ? 'La charge récente dépasse de plus de 30 % la période d’avant. Pour un début de pratique, un allègement est proposé, sans hausse automatique.'
        : 'La charge récente dépasse de plus de 30 % la période d’avant. Un allègement est proposé, sans hausse automatique.',
      debutant
        ? 'Recent load is more than 30% above the previous period. For early practice, an easier block is proposed, with no automatic increase.'
        : 'Recent load is more than 30% above the previous period. An easier block is proposed, with no automatic increase.',
    );
  }
  if (manquees !== null && manquees >= 2) {
    return proposition(
      'alleger',
      ['seances-prevues-manquees'],
      'Plusieurs séances prévues n’ont pas de sortie correspondante ; les sorties Strava ne sont pas comptées. Le volume suivant n’est pas augmenté.',
      'Several planned sessions have no matching run; Strava runs are not counted. The next volume is not increased.',
    );
  }
  if (jours === null || manquees === null) {
    return proposition(
      'indisponible',
      [
        ...(jours === null ? (['derniere-course-inconnue'] as const) : []),
        ...(manquees === null ? (['seances-prevues-inconnues'] as const) : []),
      ],
      'Adaptation indisponible : le nombre de jours sans séance ou de séances manquées n’est pas connu.',
      'Adaptation unavailable: days without a session or missed sessions are unknown.',
    );
  }
  if (entree.chargeRecente === null || entree.chargePrecedente === null) {
    return proposition(
      'indisponible',
      ['charge-non-comparable'],
      'Adaptation indisponible : la charge comparable d’une des deux périodes n’est pas connue. Une charge partielle n’est pas traitée comme une charge stable.',
      'Adaptation unavailable: comparable load for one of the two periods is unknown. A partial load is not treated as a stable load.',
    );
  }
  return proposition(
    'aucune',
    fatigue === null ? ['fatigue-non-declaree'] : [],
    'Aucune adaptation n’est proposée à partir des données actuelles.',
    'No adaptation is proposed from the current data.',
  );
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

/**
 * Une séance prévue avant aujourd’hui, sans sortie autorisée le même jour, compte comme manquée. Seuls les 14 derniers
 * jours comptent, la période que comparent déjà les charges : une vieille séance manquée ne pèse plus des mois après.
 */
export function compterSeancesManquees(
  prevus: readonly { date: string }[],
  datesJournal: readonly string[],
  aujourdhui: string,
): number {
  const faites = new Set(datesJournal);
  const debut = joursAvant(aujourdhui, 14);
  return prevus.filter((prevu) => prevu.date > debut && prevu.date < aujourdhui && !faites.has(prevu.date)).length;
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
