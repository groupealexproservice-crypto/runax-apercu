/** Lecture des fichiers GPX et TCX : des nœuds, leurs enfants et leur texte. Rien n'est converti ni interprété ici. */

import { XMLParser, XMLValidator } from 'fast-xml-parser';

export type Noeud = { [cle: string]: unknown };

const parseur = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: false,
});

/** Refuse un XML qui déclare une DTD ou une entité, avant toute analyse. */
export function xmlSansEntite(xml: string): boolean {
  return !/<!DOCTYPE/i.test(xml) && !/<!ENTITY/i.test(xml);
}

export function lireXml(xml: string): unknown {
  // Le parseur accepte certains préfixes XML tronqués. Valider la structure
  // avant de restituer des points, totaux, tours ou métadonnées partiels.
  if (!xmlSansEntite(xml) || XMLValidator.validate(xml) !== true) throw new Error('xml refuse');
  return parseur.parse(xml) as unknown;
}

export function enfants(noeud: unknown, cle: string): Noeud[] {
  if (!noeud || typeof noeud !== 'object') return [];
  const valeur = (noeud as Noeud)[cle];
  if (valeur === undefined) return [];
  return (Array.isArray(valeur) ? valeur : [valeur]).filter((x): x is Noeud => typeof x === 'object' && x !== null);
}

/** Tous les éléments de ce nom. Un élément sans contenu devient un nœud vide : `enfants`, lui, l'écarte. */
export function tous(noeud: Noeud, cle: string): Noeud[] {
  const valeur = noeud[cle];
  if (valeur === undefined) return [];
  return [valeur].flat().map((x) => (typeof x === 'object' && x !== null ? (x as Noeud) : {}));
}

export function texte(noeud: Noeud, cle: string): string | undefined {
  const valeur = noeud[cle];
  if (typeof valeur === 'string') return valeur;
  if (typeof valeur === 'number') return String(valeur);
  if (valeur && typeof valeur === 'object' && '#text' in valeur) return String((valeur as Noeud)['#text']);
  return undefined;
}

/** Heure écrite avec un fuseau : sans lui, elle ne situe aucun instant. */
export const FUSEAU_ECRIT = /(Z|[+-]\d{2}:\d{2})$/i;
