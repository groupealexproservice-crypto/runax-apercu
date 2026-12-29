/**
 * Natures des champs gardés : ce que l'outil de migration contrôle et compare (lib/serveur/migration), et ce que les
 * tables décrites écrivent et relisent (./decrites.ts).
 */
export type Nature =
  | { type: 'texte'; nul?: true }
  | { type: 'booleen' }
  /** « entier » : colonne integer ou bigint, qui refuse une fraction. */
  | { type: 'nombre'; nul?: true; entier?: true }
  | { type: 'horodatage'; nul?: true }
  | { type: 'date'; nul?: true }
  | { type: 'liste'; valeurs: readonly string[]; nul?: true }
  /**
   * Objet JSON (plan enregistré, règlement d'un challenge collectif) : colonne json, relue telle quelle. « ordreLibre » :
   * colonne jsonb, où la base range les clés à sa façon.
   */
  | { type: 'objet'; nul?: true; ordreLibre?: true }
  | { type: 'identifiants' }
  | { type: 'commentaires' };

export const texte: Nature = { type: 'texte' };
export const texteOuNul: Nature = { type: 'texte', nul: true };
export const booleen: Nature = { type: 'booleen' };
export const nombre: Nature = { type: 'nombre' };
export const entier: Nature = { type: 'nombre', entier: true };
export const entierOuNul: Nature = { type: 'nombre', entier: true, nul: true };
export const nombreOuNul: Nature = { type: 'nombre', nul: true };
export const horodatage: Nature = { type: 'horodatage' };
export const horodatageOuNul: Nature = { type: 'horodatage', nul: true };
export const jsonbOuNul: Nature = { type: 'objet', nul: true, ordreLibre: true };
export const date: Nature = { type: 'date' };
export const dateOuNulle: Nature = { type: 'date', nul: true };
export const objet: Nature = { type: 'objet' };
export const objetOuNul: Nature = { type: 'objet', nul: true };
export const liste = (valeurs: readonly string[]): Nature => ({ type: 'liste', valeurs });
export const listeOuNulle = (valeurs: readonly string[]): Nature => ({ type: 'liste', valeurs, nul: true });

export type Champs = Readonly<Record<string, Nature>>;
