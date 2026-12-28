/**
 * RUNAX Recovery Index — estimation de récupération, version 6.
 *
 * Références personnelles : la moyenne des bilans déjà saisis, pas un seuil universel.
 * Sans accord « recuperation », aucune donnée de santé n'entre ici et l'indice reste vide.
 * Ce n'est pas un avis médical. Une reprise après interruption n'est pas une promesse de guérison.
 */

import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { estDateIso } from './dates';

export interface BilanIndex {
  date: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
}

export interface IndiceRecuperation {
  version: 6;
  valeur: number | null;
  /** Date du bilan qui entre dans cette estimation, jamais celle d’un bilan non consenti. */
  dateBilan: string | null;
  confiance: 'insuffisante' | 'moyenne' | 'elevee';
  reference: 'personnelle' | 'aucune';
  facteurs: string[];
  explications: FacteurExplique[];
  nature: 'estimation';
  diagnostic: false;
}

function fatigueValide(valeur: number | null): valeur is number {
  return valeur !== null && Number.isFinite(valeur) && valeur >= 1 && valeur <= 5;
}

/**
 * Convention produit pour un conseil de la journée : uniquement le bilan consenti de cette date.
 * Les anciennes mesures restent utilisables pour l’indice historique, pas pour une fatigue actuelle.
 * Ce délai calendaire n’est pas un seuil physiologique validé.
 */
export function fatigueDeclareeDuJour(
  bilans: readonly Pick<BilanIndex, 'date' | 'fatigue'>[],
  aujourdhui: string,
  accord: boolean,
): number | null {
  if (!accord || !estDateIso(aujourdhui)) return null;
  const fatigue = bilans.find((bilan) => bilan.date === aujourdhui)?.fatigue ?? null;
  return fatigueValide(fatigue) && Number.isInteger(fatigue) ? fatigue : null;
}

function sommeilValide(valeur: number | null): valeur is number {
  return valeur !== null && Number.isFinite(valeur) && valeur > 0 && valeur <= 24 * 60;
}

function qualiteValide(valeur: number | null): valeur is number {
  return valeur !== null && Number.isFinite(valeur) && valeur >= 1 && valeur <= 5;
}

function vide(facteurs: string[], dateBilan: string | null = null): IndiceRecuperation {
  return {
    version: 6,
    valeur: null,
    dateBilan,
    confiance: 'insuffisante',
    reference: 'aucune',
    facteurs,
    explications: expliquerFacteurs(facteurs),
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
    return vide(['accord-recuperation-absent']);
  }
  if (!estDateIso(entree.aujourdhui)) return vide(['aucun-bilan']);

  const tries = [...entree.bilans]
    .filter((b) => estDateIso(b.date) && b.date <= entree.aujourdhui)
    .sort((a, b) => b.date.localeCompare(a.date));
  const dernier = tries[0] ?? null;
  if (!dernier) return vide(['aucun-bilan']);

  const historiques = tries.filter((b) => b.date < dernier.date);
  // Une note ou une mesure inutilisable ne constitue pas une observation de référence.
  const fatiguesHistoriques = historiques.map((b) => b.fatigue).filter(fatigueValide);
  const sommeilsHistoriques = historiques.map((b) => b.sommeilMin).filter(sommeilValide);
  const moyenne = (valeurs: number[]) =>
    valeurs.length === 0 ? null : valeurs.reduce((t, v) => t + v, 0) / valeurs.length;

  let points = 50;
  const facteurs: string[] = [];
  const fatigue = fatigueValide(dernier.fatigue) ? dernier.fatigue : null;
  const sommeil = sommeilValide(dernier.sommeilMin) ? dernier.sommeilMin : null;
  const qualite = qualiteValide(dernier.qualiteSommeil) ? dernier.qualiteSommeil : null;

  if (fatigue === null && sommeil === null && qualite === null) {
    return vide(['bilan-sans-mesure'], dernier.date);
  }
  if (fatigue === null || sommeil === null || qualite === null) {
    return vide(['donnees-recuperation-partielles'], dernier.date);
  }

  if (fatigue !== null) {
    const ref = moyenne(fatiguesHistoriques);
    if (ref !== null && fatigue > ref + 0.5) {
      points -= 15;
      facteurs.push('fatigue-au-dessus-de-la-reference');
    } else if (fatigue >= 4) {
      points -= 12;
      facteurs.push('fatigue-declaree-forte');
    } else {
      points += 8;
      facteurs.push('fatigue-dans-la-reference');
    }
  }
  if (sommeil !== null) {
    const ref = moyenne(sommeilsHistoriques);
    if (ref !== null && sommeil + 30 < ref) {
      points -= 12;
      facteurs.push('sommeil-sous-la-reference');
    } else if (sommeil >= 420) {
      points += 10;
      facteurs.push('sommeil-suffisant');
    }
  }
  if (qualite !== null && qualite <= 2) {
    points -= 8;
    facteurs.push('qualite-sommeil-faible');
  } else if (qualite !== null && qualite >= 4) {
    points += 4;
    facteurs.push('qualite-sommeil-bonne');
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
  const chargesCompletes = entree.chargeRecente !== null && entree.chargePrecedente !== null;
  // Convention de couverture technique, pas une probabilité de justesse clinique : la référence la moins
  // renseignée limite la confiance du composite. Les seuils 2/5 et la réduction sans charges sont inchangés.
  const couverture = Math.min(fatiguesHistoriques.length, sommeilsHistoriques.length);
  const confianceBrute = couverture >= 5 ? 'elevee' : couverture >= 2 ? 'moyenne' : 'insuffisante';
  return {
    version: 6,
    valeur,
    dateBilan: dernier.date,
    confiance: !chargesCompletes && confianceBrute === 'elevee' ? 'moyenne' : confianceBrute,
    reference: fatiguesHistoriques.length > 0 || sommeilsHistoriques.length > 0 ? 'personnelle' : 'aucune',
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}
