/**
 * BENEX Recovery Index — estimation de récupération, version 1.
 *
 * Indice composite du dernier bilan. Ce n’est pas l’indice de fatigue déclarée
 * (`lib/intelligence/recuperation.ts`).
 * Références personnelles : la moyenne des bilans déjà saisis, pas un seuil universel.
 * Sans accord « recuperation », aucune donnée de santé n'entre ici et l'indice reste vide.
 * Ce n'est pas un avis médical.
 * Choix de source canonique : en attente de validation par une personne qualifiée.
 * Les coefficients ci-dessous sont des choix d’ingénierie, pas des seuils cliniques publiés.
 */

export const STATUT_VALIDATION_RECUPERATION = 'en-attente-validation-personne-qualifiee' as const;

export const CONCEPT_COMPOSITE_DERNIER_BILAN = {
  concept: 'composite-dernier-bilan',
  appellation: 'Indice composite du dernier bilan',
  finalite:
    'Lire le dernier bilan déclaré : fatigue, sommeil, qualité de sommeil, et hausse de charge si les deux charges sont connues.',
  interpretation:
    'Un indice plus élevé décrit un dernier bilan plus favorable selon des ajustements d’ingénierie. Ce n’est pas l’indice de fatigue déclarée, qui ne lit que la fatigue sur 28 jours.',
  statutValidation: STATUT_VALIDATION_RECUPERATION,
} as const;

export interface BilanIndex {
  date: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
}

export interface IndiceRecuperation {
  version: 1;
  concept: typeof CONCEPT_COMPOSITE_DERNIER_BILAN.concept;
  appellation: typeof CONCEPT_COMPOSITE_DERNIER_BILAN.appellation;
  finalite: typeof CONCEPT_COMPOSITE_DERNIER_BILAN.finalite;
  interpretation: typeof CONCEPT_COMPOSITE_DERNIER_BILAN.interpretation;
  statutValidation: typeof STATUT_VALIDATION_RECUPERATION;
  valeur: number | null;
  confiance: 'insuffisante' | 'moyenne' | 'elevee';
  reference: 'personnelle' | 'aucune';
  facteurs: string[];
  nature: 'estimation';
  diagnostic: false;
}

function ficheVide(facteurs: string[]): IndiceRecuperation {
  return {
    version: 1,
    ...CONCEPT_COMPOSITE_DERNIER_BILAN,
    valeur: null,
    confiance: 'insuffisante',
    reference: 'aucune',
    facteurs,
    nature: 'estimation',
    diagnostic: false,
  };
}

export function indiceRecuperation(entree: {
  accord: boolean;
  bilans: readonly BilanIndex[];
  aujourdhui: string;
  chargeRecente: number | null;
  chargePrecedente: number | null;
}): IndiceRecuperation {
  if (!entree.accord) {
    return ficheVide(['accord-recuperation-absent']);
  }
  const tries = [...entree.bilans].sort((a, b) => b.date.localeCompare(a.date));
  const dernier = tries.find((b) => b.date <= entree.aujourdhui) ?? null;
  if (!dernier) return ficheVide(['aucun-bilan']);
  if (dernier.fatigue === null && dernier.sommeilMin === null && dernier.qualiteSommeil === null) {
    return ficheVide(['bilan-sans-mesure']);
  }

  const historiques = tries.filter((b) => b.date < dernier.date);
  const moyenne = (lire: (b: BilanIndex) => number | null) => {
    const valeurs = historiques.map(lire).filter((v): v is number => v !== null);
    if (valeurs.length === 0) return null;
    return valeurs.reduce((t, v) => t + v, 0) / valeurs.length;
  };

  let points = 50;
  const facteurs: string[] = [];
  if (dernier.fatigue !== null) {
    const ref = moyenne((b) => b.fatigue);
    if (ref !== null && dernier.fatigue > ref + 0.5) {
      points -= 15;
      facteurs.push('fatigue-au-dessus-de-la-reference');
    } else if (dernier.fatigue >= 4) {
      points -= 12;
      facteurs.push('fatigue-declaree-forte');
    } else {
      points += 8;
      facteurs.push('fatigue-dans-la-reference');
    }
  }
  if (dernier.sommeilMin !== null) {
    const ref = moyenne((b) => b.sommeilMin);
    if (ref !== null && dernier.sommeilMin + 30 < ref) {
      points -= 12;
      facteurs.push('sommeil-sous-la-reference');
    } else if (dernier.sommeilMin >= 420) {
      points += 10;
      facteurs.push('sommeil-suffisant');
    }
  }
  if (dernier.qualiteSommeil !== null && dernier.qualiteSommeil <= 2) {
    points -= 8;
    facteurs.push('qualite-sommeil-faible');
  }
  if (
    entree.chargeRecente !== null &&
    entree.chargePrecedente !== null &&
    entree.chargePrecedente > 0 &&
    entree.chargeRecente > entree.chargePrecedente * 1.3
  ) {
    points -= 10;
    facteurs.push('charge-en-hausse');
  }

  const valeur = Math.max(0, Math.min(100, Math.round(points)));
  return {
    version: 1,
    ...CONCEPT_COMPOSITE_DERNIER_BILAN,
    valeur,
    confiance: historiques.length >= 5 ? 'elevee' : historiques.length >= 2 ? 'moyenne' : 'insuffisante',
    reference: historiques.length > 0 ? 'personnelle' : 'aucune',
    facteurs,
    nature: 'estimation',
    diagnostic: false,
  };
}

/**
 * Tant qu’une personne qualifiée n’a pas tranché, aucune valeur unique n’est retenue.
 * La valeur la plus élevée n’est jamais choisie par défaut.
 */
export function lectureCanoniqueRecuperation(
  _composite: number | null,
  _fatigueDeclaree: number | null,
): {
  statut: typeof STATUT_VALIDATION_RECUPERATION;
  valeur: null;
  source: null;
} {
  return {
    statut: STATUT_VALIDATION_RECUPERATION,
    valeur: null,
    source: null,
  };
}
