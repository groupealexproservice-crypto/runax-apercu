#!/usr/bin/env node
/*
 * Prépare un site construit pour un aperçu servi sous un sous-chemin (GitHub Pages, par exemple
 * https://compte.github.io/depot/plateforme/). Le code de la plateforme reste écrit pour la racine ;
 * ce script ne sert qu'à l'aperçu et ne touche pas au build de production.
 *
 * - Préfixe les chemins internes (/fr, /_astro, /og, /fonts…) dans le HTML, le CSS et le JS.
 * - Recalcule les empreintes CSP des scripts et styles en ligne modifiés.
 * - Copie chaque page « x.html » qui a aussi un dossier « x/ » vers « x/index.html », parce que
 *   GitHub Pages sert le dossier quand les deux existent.
 *
 * Usage : node scripts/prefixer-apercu.mjs dist /depot/plateforme https://compte.github.io
 */
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const [dossier, prefixeBrut, origine = ''] = process.argv.slice(2);
if (!dossier || !prefixeBrut || !prefixeBrut.startsWith('/')) {
  console.error('Usage : node scripts/prefixer-apercu.mjs <dist> </sous/chemin> [origine]');
  process.exit(1);
}
const prefixe = prefixeBrut.replace(/\/$/, '');

// Entrées de premier niveau du site : seuls les chemins qui y mènent sont préfixés.
const entrees = new Set(
  readdirSync(dossier).map((nom) => nom.replace(/\.html$/, '').replace(/\\/g, '')),
);
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alternatives = [...entrees]
  .sort((a, b) => b.length - a.length)
  .map(echapper)
  .join('|');
const delimiteurs = [
  '"',
  "'",
  '`',
  '\\(',
  '&quot;',
  '&#34;',
  ', ',
  ...(origine ? [echapper(origine)] : []),
];
const motif = new RegExp(`(${delimiteurs.join('|')})/(${alternatives})(?=[/"'\`?#)&,. ]|$)`, 'g');
const prefixer = (texte) =>
  texte
    .replace(motif, (_, avant, entree) => `${avant}${prefixe}/${entree}`)
    .replace(/scope:\s*(['"])\/\1/g, (_, q) => `scope:${q}${prefixe}/${q}`);

const empreinte = (contenu) => `sha256-${createHash('sha256').update(contenu).digest('base64')}`;

function traiterHtml(html) {
  const remplacements = [];
  const blocs = /<(script|style)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
  let resultat = html.replace(blocs, (bloc, balise, attributs = '', contenu) => {
    if (balise === 'script' && /\ssrc=/.test(attributs)) return prefixer(bloc);
    const nouveau = prefixer(contenu);
    if (nouveau !== contenu) remplacements.push([empreinte(contenu), empreinte(nouveau)]);
    return `<${balise}${prefixer(attributs)}>${nouveau}</${balise}>`;
  });
  // Le reste du document (hors blocs déjà traités) : on préfixe les attributs.
  resultat = resultat.replace(/(<(?!script|style)[a-zA-Z][^>]*>)/g, (balise) => prefixer(balise));
  for (const [ancienne, nouvelle] of remplacements)
    resultat = resultat.split(ancienne).join(nouvelle);
  return resultat;
}

let fichiers = 0;
function parcourir(chemin) {
  for (const nom of readdirSync(chemin)) {
    const complet = join(chemin, nom);
    if (statSync(complet).isDirectory()) {
      parcourir(complet);
      continue;
    }
    const ext = nom.split('.').pop();
    if (!['html', 'css', 'js', 'mjs', 'json', 'xml', 'webmanifest', 'txt'].includes(ext)) continue;
    const avant = readFileSync(complet, 'utf8');
    const apres = ext === 'html' ? traiterHtml(avant) : prefixer(avant);
    if (apres !== avant) {
      writeFileSync(complet, apres);
      fichiers += 1;
    }
  }
}
parcourir(dossier);

// Pages qui ont aussi un dossier du même nom : GitHub Pages sert alors le dossier.
let copies = 0;
function dupliquer(chemin) {
  for (const nom of readdirSync(chemin)) {
    const complet = join(chemin, nom);
    if (statSync(complet).isDirectory()) {
      dupliquer(complet);
      const page = `${complet}.html`;
      if (existsSync(page) && !existsSync(join(complet, 'index.html'))) {
        copyFileSync(page, join(complet, 'index.html'));
        copies += 1;
      }
    }
  }
}
dupliquer(dossier);

console.log(
  `Aperçu sous ${prefixe} : ${fichiers} fichiers préfixés, ${copies} pages dupliquées en index.html.`,
);
