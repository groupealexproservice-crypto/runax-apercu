/**
 * BENEX Adaptive Training Engine — propositions, jamais d'application automatique.
 * Une hausse de charge injustifiée est refusée. L'athlète (ou le coach) décide.
 * Une reprise après interruption n'est pas une promesse médicale.
 */

export interface PropositionAdaptation {
  version: 3;
  code: 'aucune' | 'alleger' | 'recuperer' | 'reprendre' | 'indisponible';
  texte: string;
  texteEn: string;
  appliquee: false;
  reversible: true;
  diagnostic: false;
}

function proposition(code: PropositionAdaptation['code'], texte: string, texteEn: string): PropositionAdaptation {
  return { version: 3, code, texte, texteEn, appliquee: false, reversible: true, diagnostic: false };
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

  if (jours !== null && jours >= 10) {
    return proposition(
      'reprendre',
      'Plus de dix jours sans séance enregistrée. Une reprise progressive est proposée ; rien n’est modifié sans votre accord. Ce n’est pas un avis médical ni une promesse de retour à la charge d’avant.',
      'More than ten days without a logged session. A gradual return is proposed; nothing changes without your agreement. This is not medical advice and not a promise to regain previous load.',
    );
  }
  if (fatigue !== null && fatigue >= 4) {
    return proposition(
      'recuperer',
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
      'Plusieurs séances prévues n’ont pas de sortie correspondante. Le volume suivant n’est pas augmenté.',
      'Several planned sessions have no matching run. The next volume is not increased.',
    );
  }
  if (jours === null || manquees === null) {
    return proposition(
      'indisponible',
      'Adaptation indisponible : le nombre de jours sans séance ou de séances manquées n’est pas connu.',
      'Adaptation unavailable: days without a session or missed sessions are unknown.',
    );
  }
  return proposition(
    'aucune',
    'Aucune adaptation n’est proposée à partir des données actuelles.',
    'No adaptation is proposed from the current data.',
  );
}
