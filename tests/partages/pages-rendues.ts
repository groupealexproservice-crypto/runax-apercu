/**
 * Lecture d'une page rendue en HTML par un test (tests/unit/pages-*.test.ts) : ses textes dans l'ordre, ses liens, son fil
 * d'Ariane, ses cartes, et l'absence de français dans la version anglaise.
 */
import { expect } from 'vitest';
import { RESTE_FRANCAIS } from './reste-francais';

const decoder = (texte: string) =>
  texte.replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&');

/**
 * Textes d'un morceau de page, dans l'ordre, un par élément ; les noms donnés aux lecteurs d'écran d'abord. Le script que
 * React ajoute à une page qui a un formulaire (l'envoi avant la fin du chargement) n'en fait pas partie.
 */
export function textes(html: string): string[] {
  const noms = [...html.matchAll(/aria-label="([^"]*)"/g)].map(([, nom = '']) => nom);
  const visibles = html
    .replace(/<script>[\s\S]*?<\/script>/g, '')
    .split(/<[^>]*>/)
    .map((texte) => texte.trim());
  return [...noms, ...visibles].filter((texte) => texte !== '').map(decoder);
}

/** Cartes d'une liste (décisions, athlètes, programmes, sorties). */
export function cartes(html: string): string[] {
  return [...html.matchAll(/<article [\s\S]*?<\/article>/g)].map(([carte]) => carte);
}

/** Adresses des liens, dans l'ordre ; un lien vers une page restée dans une autre langue est signalé. */
export const liens = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>/g)].map(([balise, href = '']) =>
    balise.includes('hrefLang') ? `${href} (autre langue)` : href,
  );

/** Étapes du fil d'Ariane, dans l'ordre. */
export const fil = (html: string) => textes(/<ol class="crumbs">[\s\S]*?<\/ol>/.exec(html)?.[0] ?? '');

/** Aucun texte de la page anglaise n'est resté en français. */
export function verifierAnglais(html: string): void {
  for (const texte of textes(html)) expect(texte).not.toMatch(RESTE_FRANCAIS);
}
