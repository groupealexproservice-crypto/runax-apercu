/**
 * BENEX Recovery Index — estimation de récupération, version 1.
 *
 * Références personnelles : la moyenne des bilans déjà saisis, pas un seuil universel.
 * Sans accord « recuperation », aucune donnée de santé n'entre ici et l'indice reste vide.
 * Ce n'est pas un avis médical.
 */

export interface BilanIndex {
  date: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
}

export interface IndiceRecuperation {
  version: 1;
  valeur: number | null;
  confiance: 'insuffisante' | 'moyenne' | 'elevee';
  reference: 'personnelle' | 'aucune';
  facteurs: string[];
  nature: 'estimation';
  diagnostic: false;
}

export function indiceRecuperation(entree: {
  accord: boolean;
  bilans: readonly BilanIndex[];
  aujourdhui: string;
  chargeRecente: number | null;
  chargePrecedente: number | null;
}): IndiceRecuperation {
  const vide: IndiceRecuperation = {
    version: 1,
    valeur: null,
    confiance: 'insuffisante',
    reference: 'aucune',
    facteurs: [],
    nature: 'estimation',
    diagnostic: false,
  };
  if (!entree.accord) {
    return { ...vide, facteurs: ['accord-recuperation-absent'] };
  }
  const tries = [...entree.bilans]
    .filter((bilan) => bilan.date <= entree.aujourdhui)
    .sort((a, b) => b.date.localeCompare(a.date));
  const dernier = tries[0] ?? null;
  if (!dernier) return { ...vide, facteurs: ['aucun-bilan'] };
  if (dernier.fatigue === null && dernier.sommeilMin === null && dernier.qualiteSommeil === null) {
    return { ...vide, facteurs: ['bilan-sans-mesure'] };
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
    valeur,
    confiance: historiques.length >= 5 ? 'elevee' : historiques.length >= 2 ? 'moyenne' : 'insuffisante',
    reference: historiques.length > 0 ? 'personnelle' : 'aucune',
    facteurs,
    nature: 'estimation',
    diagnostic: false,
  };
}
