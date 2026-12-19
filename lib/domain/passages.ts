/**
 * Temps de passage au kilomètre, gardés sans coordonnées.
 * Chaque durée est un nombre entier de secondes, borné pour refuser une allure impossible.
 */

export interface PassagesStockes {
  v: 1;
  secondes: number[];
}

export const PASSAGES_MAX = 200;
/** 36 s/km correspond à 100 km/h : en dessous, le passage est refusé. */
export const PASSAGE_MIN_S = 36;
export const PASSAGE_MAX_S = 7_200;
const TEXTE_MAX = 8_000;

/** Lit les passages envoyés à l’enregistrement. Null si le texte est absent, illisible ou hors bornes. */
export function lirePassages(brut: string): PassagesStockes | null {
  if (brut.length === 0 || brut.length > TEXTE_MAX) return null;
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut) as unknown;
  } catch {
    return null;
  }
  return passagesGardables(valeur);
}

export function passagesGardables(valeur: unknown): PassagesStockes | null {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) return null;
  const objet = valeur as { v?: unknown; secondes?: unknown };
  if (objet.v !== 1 || !Array.isArray(objet.secondes)) return null;
  if (objet.secondes.length < 1 || objet.secondes.length > PASSAGES_MAX) return null;
  const secondes: number[] = [];
  for (const item of objet.secondes) {
    if (typeof item !== 'number' || !Number.isFinite(item)) return null;
    const arrondi = Math.round(item);
    if (arrondi < PASSAGE_MIN_S || arrondi > PASSAGE_MAX_S) return null;
    secondes.push(arrondi);
  }
  return { v: 1, secondes };
}

/** Durées des kilomètres complets, seulement quand chaque kilomètre a un temps lu dans le fichier. */
export function passagesDepuisKilometres(kilometres: readonly { dureeS: number | null }[]): PassagesStockes | null {
  if (kilometres.length === 0 || kilometres.length > PASSAGES_MAX) return null;
  const secondes: number[] = [];
  for (const kilometre of kilometres) {
    if (kilometre.dureeS === null) return null;
    secondes.push(kilometre.dureeS);
  }
  return passagesGardables({ v: 1, secondes });
}
