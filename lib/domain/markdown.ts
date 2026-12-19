/**
 * Rendu Markdown des textes écrits par un coach. marked ne filtre pas le HTML :
 * seules quelques balises de mise en forme ressortent, sans attribut ni adresse javascript.
 */

import { Marked } from 'marked';

const moteur = new Marked({ gfm: false, async: false });
const BALISES = new Set(['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a']);

function adresseSure(href: string): boolean {
  return href.startsWith('/') || /^https?:\/\//i.test(href);
}

/** Retire les scripts et ne garde que les balises de la liste. */
export function assainirHtml(html: string): string {
  const sansScript = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b[^>]*>/gi, '')
    .replace(/<style\b[^>]*>/gi, '');
  return sansScript.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (tout, nom: string, attrs: string) => {
    const balise = nom.toLowerCase();
    if (!BALISES.has(balise)) return '';
    if (balise === 'br') return '<br>';
    if (tout.startsWith('</')) return `</${balise}>`;
    if (balise !== 'a') return `<${balise}>`;
    const href = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const cible = href?.[1] ?? href?.[2] ?? href?.[3] ?? '';
    if (!adresseSure(cible)) return '';
    return `<a href="${cible.replaceAll('"', '')}">`;
  });
}

/** Markdown → HTML assaini. Le texte brut reste du texte. */
export function rendreMarkdown(source: string): string {
  const brut = moteur.parse(source, { async: false }) as string;
  return assainirHtml(brut);
}
