/** Arithmétique de déclarations fictives : ni conseil, ni mesure, ni estimation des apports réels. */
export const NUTRIMENTS = ['glucides', 'sucres', 'proteines', 'lipides', 'fibres', 'sodium'] as const;
type Nutriment = (typeof NUTRIMENTS)[number];
type UniteQuantite = 'g' | 'mL';
type Unite = UniteQuantite | 'mg';
type Langue = 'fr' | 'en';
export type EtiquetteDeclaree = {
  source: 'etiquette-declaree';
  base: { type: '100'; unite: UniteQuantite } | { type: 'portion'; unite: UniteQuantite; taille: number };
  /** Valeurs d'étiquette dans l'unité fixée au nutriment, pour la base indiquée. */
  valeurs: Partial<Record<Nutriment, number | null>>;
};
export interface DeclarationNutrition {
  /** Identifiant local fictif d'une déclaration, jamais une identité personnelle. */
  id: string;
  quantite: number | null;
  unite: UniteQuantite;
  etiquette: EtiquetteDeclaree | null;
}
type Etat = 'complete' | 'partielle' | 'indisponible' | 'vide';
type Mesure = {
  valeur: number | null;
  etat: Etat;
  unite: Unite;
  connues: number;
  inconnues: number;
  nature: 'somme-declaree' | 'sous-total-connu' | 'absence';
};
export type SyntheseNutrition =
  | { version: 1; etat: 'abstention'; raison: 'declaration-invalide' | 'conflit-rejeu' | 'arithmetique-invalide' }
  | {
      version: 1;
      etat: 'disponible';
      declarations: number;
      quantites: Record<UniteQuantite, Mesure>;
      nutriments: Record<Nutriment, Mesure>;
      methode: 'arithmetique-etiquettes-declarees';
      source: 'etiquettes-declarees-ou-absentes';
    };

const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const qUnite = (v: unknown): v is UniteQuantite => v === 'g' || v === 'mL';
const nutrimentUnite = (n: Nutriment): Unite => (n === 'sodium' ? 'mg' : 'g');
type Normalisee = {
  id: string;
  quantite: number | null;
  unite: UniteQuantite;
  etiquette: { base: number; type: '100' | 'portion'; valeurs: (number | null)[] } | null;
};

function normaliser(d: DeclarationNutrition): Normalisee | null {
  if (
    !d ||
    typeof d.id !== 'string' ||
    !/^[a-z0-9-]{1,64}$/.test(d.id) ||
    !qUnite(d.unite) ||
    !(d.quantite === null || nombre(d.quantite))
  )
    return null;
  const base = { id: d.id, quantite: d.quantite === 0 ? 0 : d.quantite, unite: d.unite };
  if (d.etiquette === null) return { ...base, etiquette: null };
  const e = d.etiquette;
  if (
    !e ||
    e.source !== 'etiquette-declaree' ||
    !e.base ||
    e.base.unite !== d.unite ||
    !e.valeurs ||
    typeof e.valeurs !== 'object' ||
    Array.isArray(e.valeurs) ||
    Object.keys(e.valeurs).some((k) => !(NUTRIMENTS as readonly string[]).includes(k))
  )
    return null;
  const taille = e.base.type === '100' ? 100 : e.base.type === 'portion' ? e.base.taille : null;
  if (!nombre(taille) || taille <= 0) return null;
  const valeurs = NUTRIMENTS.map((n) => (Object.hasOwn(e.valeurs, n) ? (e.valeurs[n] ?? null) : null));
  if (valeurs.some((v) => v !== null && !nombre(v))) return null;
  return { ...base, etiquette: { base: taille, type: e.base.type, valeurs: valeurs.map((v) => (v === 0 ? 0 : v)) } };
}

function mesurer(valeurs: readonly (number | null)[], unite: Unite): Mesure | null {
  const connues = valeurs.filter((v): v is number => v !== null);
  const inconnues = valeurs.length - connues.length;
  const somme = connues.reduce((a, b) => a + b, 0);
  if (!nombre(somme)) return null;
  const etat: Etat =
    valeurs.length === 0 ? 'vide' : connues.length === 0 ? 'indisponible' : inconnues > 0 ? 'partielle' : 'complete';
  return {
    valeur: connues.length === 0 ? null : somme,
    etat,
    unite,
    connues: connues.length,
    inconnues,
    nature: connues.length === 0 ? 'absence' : inconnues > 0 ? 'sous-total-connu' : 'somme-declaree',
  };
}

/** Synthèse des lignes données, pas un relevé exhaustif des consommations d'une personne. */
export function syntheseNutritionDeclaree(declarations: readonly DeclarationNutrition[]): SyntheseNutrition {
  const refus = (raison: 'declaration-invalide' | 'conflit-rejeu' | 'arithmetique-invalide'): SyntheseNutrition => ({
    version: 1,
    etat: 'abstention',
    raison,
  });
  const uniques = new Map<string, Normalisee>();
  for (const brute of declarations) {
    const d = normaliser(brute);
    if (!d) return refus('declaration-invalide');
    const deja = uniques.get(d.id);
    if (deja && JSON.stringify(deja) !== JSON.stringify(d)) return refus('conflit-rejeu');
    uniques.set(d.id, d);
  }
  // L'ordre est fixé avant sommation pour une projection reproductible.
  const lignes = [...uniques.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const g = mesurer(
    lignes.filter((d) => d.unite === 'g').map((d) => d.quantite),
    'g',
  );
  const mL = mesurer(
    lignes.filter((d) => d.unite === 'mL').map((d) => d.quantite),
    'mL',
  );
  if (!g || !mL) return refus('arithmetique-invalide');
  const paires: [Nutriment, Mesure][] = [];
  for (const [i, n] of NUTRIMENTS.entries()) {
    const valeurs: (number | null)[] = [];
    for (const d of lignes) {
      const v = d.etiquette?.valeurs[i] ?? null;
      if (v === null || d.quantite === null || !d.etiquette) {
        valeurs.push(null);
        continue;
      }
      if (v === 0 || d.quantite === 0) {
        valeurs.push(0);
        continue;
      }
      const produit = (d.quantite / d.etiquette.base) * v;
      // Ni débordement ni zéro artificiel par sous-flux de données strictement positives.
      if (!nombre(produit) || produit === 0) return refus('arithmetique-invalide');
      valeurs.push(produit);
    }
    const mesure = mesurer(valeurs, nutrimentUnite(n));
    if (!mesure) return refus('arithmetique-invalide');
    paires.push([n, mesure]);
  }
  return {
    version: 1,
    etat: 'disponible',
    declarations: lignes.length,
    quantites: { g, mL },
    nutriments: Object.fromEntries(paires) as Record<Nutriment, Mesure>,
    methode: 'arithmetique-etiquettes-declarees',
    source: 'etiquettes-declarees-ou-absentes',
  };
}

const LIBELLES = {
  fr: {
    abstention: 'Synthèse refusée : déclaration ou calcul invalide',
    complete: 'Somme des valeurs déclarées',
    partielle: 'Sous-total connu seulement',
    indisponible: 'Données insuffisantes',
    vide: 'Aucune déclaration',
    limite: 'Arithmétique des déclarations, pas une mesure ni un conseil nutritionnel.',
  },
  en: {
    abstention: 'Summary refused: invalid declaration or arithmetic',
    complete: 'Sum of declared values',
    partielle: 'Known subtotal only',
    indisponible: 'Insufficient data',
    vide: 'No declarations',
    limite: 'Arithmetic of declarations, not a measurement or nutrition advice.',
  },
} as const;
export function libelleNutritionDeclaree(etat: Etat | 'abstention', langue: Langue) {
  return { etat: LIBELLES[langue][etat], limite: LIBELLES[langue].limite };
}

const LIBELLES_NUTRIMENTS: Record<Nutriment, Record<Langue, string>> = {
  glucides: { fr: 'Glucides', en: 'Carbohydrates' },
  sucres: { fr: 'Sucres', en: 'Sugars' },
  proteines: { fr: 'Protéines', en: 'Protein' },
  lipides: { fr: 'Lipides', en: 'Fat' },
  fibres: { fr: 'Fibres', en: 'Fiber' },
  sodium: { fr: 'Sodium', en: 'Sodium' },
};
export function libelleNutrimentDeclare(nutriment: Nutriment, langue: Langue) {
  return { texte: LIBELLES_NUTRIMENTS[nutriment][langue], unite: nutrimentUnite(nutriment) };
}
