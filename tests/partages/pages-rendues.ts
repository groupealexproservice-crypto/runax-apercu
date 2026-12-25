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

/** Texte de l'élément qui porte cet identifiant. */
function texteDe(html: string, id: string): string {
  const cle = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const contenu = new RegExp(`<(\\w+)\\b[^>]*\\bid="${cle}"[^>]*>([\\s\\S]*?)</\\1>`).exec(html)?.[2] ?? '';
  return textes(contenu).join(' ');
}

/**
 * Ce qu'un lecteur d'écran suit pour se déplacer : deux zones de même rôle n'ont pas le même nom, et les titres ne sautent
 * aucun niveau. Le navigateur le vérifie aussi (axe) ; ici, la réponse arrive tout de suite, pour chaque page rendue.
 */
export function defautsDeStructure(html: string): string[] {
  const defauts: string[] = [];
  const vus = new Set<string>();
  for (const [, balise = '', attributs = ''] of html.matchAll(/<(section|nav|aside|div)\b([^>]*)>/g)) {
    if (balise === 'div' && !attributs.includes('role="region"')) continue;
    const id = /aria-labelledby="([^"]*)"/.exec(attributs)?.[1];
    const nom = id === undefined ? (/aria-label="([^"]*)"/.exec(attributs)?.[1] ?? '') : texteDe(html, id);
    if (nom === '') continue;
    const repere = `${balise === 'nav' || balise === 'aside' ? balise : 'region'} « ${nom} »`;
    if (vus.has(repere)) defauts.push(`${repere} : deux fois`);
    vus.add(repere);
  }
  const niveaux = [...html.matchAll(/<h([1-6])\b/g)].map(([, niveau]) => Number(niveau));
  niveaux.forEach((niveau, rang) => {
    const precedent = niveaux[rang - 1];
    if (precedent !== undefined && niveau > precedent + 1) defauts.push(`h${precedent} puis h${niveau}`);
  });
  return defauts;
}
