/**
 * Empreintes des données (A2.5) : SHA-256 de chaque collection, sous une forme normalisée, pour vérifier qu'un
 * transfert n'a rien perdu ni modifié, sans comparer ni afficher les données elles-mêmes.
 *
 * Normalisation, la même des deux côtés :
 * - seuls les champs du schéma comptent, dans l'ordre du schéma (l'analyse refuse tout champ inconnu avant l'import) ;
 * - un champ absent vaut null ; une collection facultative absente vaut une liste vide ; la version est exclue ;
 * - un horodatage est réécrit au format de toISOString() : deux écritures du même instant ont la même empreinte ;
 * - l'ordre des listes compte (sorties, bravos, commentaires, journal), comme dans les deux stockages ;
 * - les objets JSON (plans) gardent l'ordre de leurs clés, que la colonne json conserve ; ceux d'une colonne jsonb
 *   (dessin, tours, passages et accords d'une sortie) ont leurs clés rangées, parce que la base ne garde pas leur ordre.
 */
import { createHash } from 'node:crypto';
import type { Donnees } from '../modele';
import {
  CHAMPS_COMMENTAIRE,
  COLLECTIONS,
  NOMS_COLLECTIONS,
  type Champs,
  type Nature,
  type NomCollection,
} from './schema';

export interface Empreintes {
  globale: string;
  collections: Record<NomCollection, string>;
}

function clesRangees(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(clesRangees);
  if (typeof valeur !== 'object' || valeur === null) return valeur;
  const champs = Object.entries(valeur).map(([cle, contenu]) => [cle, clesRangees(contenu)] as const);
  return Object.fromEntries(champs.sort(([a], [b]) => (a < b ? -1 : 1)));
}

function normaliserValeur(nature: Nature, valeur: unknown): unknown {
  if (valeur === undefined || valeur === null) return null;
  if (nature.type === 'horodatage' && typeof valeur === 'string') {
    const instant = Date.parse(valeur);
    return Number.isFinite(instant) ? new Date(instant).toISOString() : valeur;
  }
  if (nature.type === 'commentaires' && Array.isArray(valeur)) {
    return valeur.map((commentaire: unknown) => normaliserEnregistrement(CHAMPS_COMMENTAIRE, commentaire));
  }
  return nature.type === 'objet' && nature.ordreLibre ? clesRangees(valeur) : valeur;
}

function normaliserEnregistrement(champs: Champs, enregistrement: unknown): Record<string, unknown> {
  const source = (typeof enregistrement === 'object' && enregistrement !== null ? enregistrement : {}) as Record<
    string,
    unknown
  >;
  return Object.fromEntries(
    Object.entries(champs).map(([nom, nature]) => [nom, normaliserValeur(nature, source[nom])]),
  );
}

/** Collections normalisées, dans l'ordre d'import. */
export function normaliserDonnees(donnees: Donnees): Record<NomCollection, Record<string, unknown>[]> {
  const brutes = donnees as unknown as Record<string, unknown>;
  return Object.fromEntries(
    NOMS_COLLECTIONS.map((nom) => {
      const liste = brutes[nom];
      const enregistrements = Array.isArray(liste) ? liste : [];
      return [nom, enregistrements.map((e: unknown) => normaliserEnregistrement(COLLECTIONS[nom].champs, e))];
    }),
  ) as Record<NomCollection, Record<string, unknown>[]>;
}

function sha256(texte: string): string {
  return createHash('sha256').update(texte, 'utf8').digest('hex');
}

export function calculerEmpreintes(donnees: Donnees): Empreintes {
  const normalisees = normaliserDonnees(donnees);
  const collections = Object.fromEntries(
    NOMS_COLLECTIONS.map((nom) => [nom, sha256(JSON.stringify(normalisees[nom]))]),
  ) as Record<NomCollection, string>;
  const globale = sha256(JSON.stringify(NOMS_COLLECTIONS.map((nom) => [nom, collections[nom]])));
  return { globale, collections };
}

/** Collections dont l'empreinte diffère, dans l'ordre d'import. */
export function collectionsDifferentes(a: Empreintes, b: Empreintes): NomCollection[] {
  return NOMS_COLLECTIONS.filter((nom) => a.collections[nom] !== b.collections[nom]);
}
