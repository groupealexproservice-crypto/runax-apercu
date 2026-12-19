/**
 * Rendu Markdown des textes écrits par un coach. marked ne filtre pas le HTML :
 * seules quelques balises de mise en forme ressortent, sans attribut ni adresse javascript.
 * Une balise incomplète est échappée : elle ne doit pas atteindre la page telle quelle.
 */

import { Marked } from 'marked';

const moteur = new Marked({ gfm: false, async: false });
const BALISES = new Set(['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a']);

/** Le navigateur décode les entités avant de suivre le lien. On les lit d’abord. */
function decoderEntites(valeur: string): string {
  let courant = valeur;
  for (let tour = 0; tour < 5; tour += 1) {
    const suivant = courant.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (tout, nom: string) => {
      const codeNom = nom.toLowerCase();
      if (codeNom === 'amp') return '&';
      if (codeNom === 'lt') return '<';
      if (codeNom === 'gt') return '>';
      if (codeNom === 'quot') return '"';
      if (codeNom === 'apos') return "'";
      const code = codeNom.startsWith('#x')
        ? Number.parseInt(codeNom.slice(2), 16)
        : Number.parseInt(codeNom.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return tout;
      return String.fromCodePoint(code);
    });
    if (suivant === courant) return courant;
    courant = suivant;
  }
  return courant;
}

function hrefNet(href: string): string {
  return decoderEntites(href).replace(/[\u0000-\u0020]+/g, '');
}

function adresseSure(href: string): boolean {
  const cible = hrefNet(href);
  // Une entité encore présente serait décodée par le navigateur après ce contrôle.
  if (/&(?:#|[a-zA-Z][a-zA-Z0-9]*;)/.test(cible)) return false;
  if (cible.startsWith('/') && !cible.startsWith('//') && !cible.startsWith('/\\')) return true;
  return /^https?:\/\//i.test(cible);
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
  return `<a href="${echapperAttribut(hrefNet(href))}">`;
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
    const suivant = source[index + 1];
    const nomCommence = suivant === '/' ? /[a-zA-Z]/.test(source[index + 2] ?? '') : /[a-zA-Z]/.test(suivant ?? '');
    if (!nomCommence) {
      sortie += '&lt;';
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
