/**
 * Rendu Markdown des textes écrits par un coach. marked ne filtre pas le HTML :
 * seules quelques balises de mise en forme ressortent, sans attribut ni adresse javascript.
 * Une balise incomplète est échappée : elle ne doit pas atteindre la page telle quelle.
 */

import { Marked } from 'marked';

const moteur = new Marked({ gfm: false, async: false });
const BALISES = new Set(['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a']);

function adresseSure(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) return true;
  return /^https?:\/\//i.test(href);
}

function echapperAttribut(valeur: string): string {
  return valeur.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** Fin de balise, en ignorant un `>` placé dans un attribut entre guillemets. */
function finDeBalise(html: string, debut: number): number {
  let guillemet: '"' | "'" | null = null;
  for (let i = debut + 1; i < html.length; i += 1) {
    const caractere = html[i];
    if (guillemet) {
      if (caractere === guillemet) guillemet = null;
      continue;
    }
    if (caractere === '"' || caractere === "'") {
      guillemet = caractere;
      continue;
    }
    if (caractere === '>') return i;
  }
  return -1;
}

function hrefDe(attributs: string): string {
  const trouve = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(attributs);
  return trouve?.[1] ?? trouve?.[2] ?? trouve?.[3] ?? '';
}

function baliseSure(brut: string): string {
  const fermante = brut.startsWith('</');
  const corps = brut.slice(fermante ? 2 : 1, -1).trim();
  const nom = /^([a-zA-Z][a-zA-Z0-9]*)/.exec(corps)?.[1]?.toLowerCase();
  if (!nom || !BALISES.has(nom)) return '';
  if (nom === 'br') return fermante ? '' : '<br>';
  if (fermante) return `</${nom}>`;
  if (nom !== 'a') return `<${nom}>`;
  const href = hrefDe(corps.slice(nom.length));
  if (!adresseSure(href)) return '';
  return `<a href="${echapperAttribut(href)}">`;
}

/** Retire les scripts et ne garde que les balises complètes de la liste. */
export function assainirHtml(html: string): string {
  let source = html.replace(/<!--[\s\S]*?-->/g, '');
  const commentaire = source.indexOf('<!--');
  if (commentaire >= 0) source = source.slice(0, commentaire);
  source = source.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<(script|style)\b[\s\S]*$/gi, '');

  let sortie = '';
  let ancres = 0;
  let index = 0;
  while (index < source.length) {
    if (source[index] !== '<') {
      sortie += source[index];
      index += 1;
      continue;
    }
    const fin = finDeBalise(source, index);
    if (fin < 0) {
      sortie += '&lt;';
      index += 1;
      continue;
    }
    const sure = baliseSure(source.slice(index, fin + 1));
    if (sure === '</a>' && ancres === 0) {
      index = fin + 1;
      continue;
    }
    if (sure.startsWith('<a ')) ancres += 1;
    if (sure === '</a>') ancres -= 1;
    sortie += sure;
    index = fin + 1;
  }
  return sortie;
}

/** Markdown → HTML assaini. Le texte brut reste du texte. */
export function rendreMarkdown(source: string): string {
  const brut = moteur.parse(source, { async: false }) as string;
  return assainirHtml(brut);
}
