#!/usr/bin/env node
/**
 * Vérifie le référencement du site construit (dossier dist) :
 * langue, titre et description uniques, canonique, images de partage présentes,
 * données structurées lisibles et autorisées, hreflang réciproque, sitemap cohérent.
 * Usage : node scripts/verif-seo.mjs   (après npm run build)
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const erreurs = [];
const signaler = (page, message) => erreurs.push(`${page} : ${message}`);

// Pages hors index : redirection racine, 404 et système de design.
const horsIndex = new Set(['index.html', '404.html', 'design.html']);
// Types schema.org permis (brief, section 9.4). Event attend une date confirmée.
const typesPermis = new Set([
  'Organization',
  'WebSite',
  'Person',
  'Course',
  'ItemList',
  'VideoObject',
  'FAQPage',
  'BreadcrumbList',
  'Offer',
]);

function pages(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === '_astro' ? [] : pages(chemin);
    return nom.endsWith('.html') ? [chemin] : [];
  });
}

const attribut = (balise, nom) =>
  balise.match(new RegExp(`${nom}="([^"]*)"`))?.[1]?.replaceAll('&amp;', '&');
const meta = (html, cle) => {
  const balise = html.match(new RegExp(`<meta (?:name|property)="${cle}" [^>]*>`))?.[0];
  return balise ? attribut(balise, 'content') : undefined;
};
const versFichier = (url) => {
  const chemin = new URL(url).pathname.replace(/^\//, '');
  return chemin.includes('.') ? join(dist, chemin) : join(dist, `${chemin}.html`);
};

const titres = new Map();
const descriptions = new Map();
const alternatives = new Map();
const canoniques = new Map();

for (const fichier of pages(dist)) {
  const page = relative(dist, fichier).split(sep).join('/');
  const html = readFileSync(fichier, 'utf8');
  // L'anglais n'existe qu'en structure, non indexée : rien à vérifier.
  if (horsIndex.has(page) || page === 'en.html' || page.startsWith('en/')) continue;

  if (!/<html lang="(fr|en)-CA"/.test(html)) signaler(page, 'langue absente sur <html>');

  const titre = html.match(/<title>([^<]*)<\/title>/)?.[1];
  if (!titre) signaler(page, 'titre absent');
  else titres.set(titre, [...(titres.get(titre) ?? []), page]);

  const description = meta(html, 'description');
  if (!description || description.length < 50) signaler(page, 'description absente ou trop courte');
  else descriptions.set(description, [...(descriptions.get(description) ?? []), page]);

  const canonique = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  if (!canonique?.startsWith('http')) signaler(page, 'canonique absente ou relative');
  else canoniques.set(canonique, page);

  for (const cle of ['og:image', 'twitter:image']) {
    const image = meta(html, cle);
    if (!image) signaler(page, `${cle} absente`);
    else if (!existsSync(versFichier(image))) signaler(page, `${cle} introuvable (${image})`);
  }
  if (meta(html, 'og:image:alt') === undefined) signaler(page, 'og:image:alt absent');

  const liens = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  if (liens.length) {
    if (!liens.some(([, l]) => l === 'x-default')) signaler(page, 'hreflang sans x-default');
    if (!liens.some(([, , h]) => h === canonique))
      signaler(page, 'hreflang sans la page elle-même');
    alternatives.set(canonique, new Set(liens.map(([, , h]) => h)));
  }

  for (const [, json] of html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    let donnees;
    try {
      donnees = JSON.parse(json);
    } catch {
      signaler(page, 'JSON-LD illisible');
      continue;
    }
    if (donnees['@context'] !== 'https://schema.org') signaler(page, 'JSON-LD sans @context');
    if (!typesPermis.has(donnees['@type']))
      signaler(page, `type schema.org non prévu : ${donnees['@type']}`);
    if ('founder' in donnees) signaler(page, 'propriété « founder » interdite');
    if (donnees['@type'] === 'BreadcrumbList') {
      for (const m of donnees.itemListElement)
        if (!existsSync(versFichier(m.item))) signaler(page, `fil d'Ariane vers ${m.item} absent`);
    }
  }
}

for (const [titre, liste] of titres)
  if (liste.length > 1) signaler(liste.join(', '), `titre en double « ${titre} »`);
for (const [, liste] of descriptions)
  if (liste.length > 1) signaler(liste.join(', '), 'description en double');

// hreflang réciproque : chaque équivalent annonce la page en retour.
for (const [page, liens] of alternatives)
  for (const lien of liens)
    if (lien !== page && !alternatives.get(lien)?.has(page))
      signaler(page, `hreflang non réciproque avec ${lien}`);

// Sitemap : chaque adresse existe, est canonique et n'est ni la 404 ni le système de design.
const index = join(dist, 'sitemap-index.xml');
if (!existsSync(index)) signaler('sitemap', 'sitemap-index.xml absent');
else {
  const morceaux = [...readFileSync(index, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)];
  let total = 0;
  for (const [, url] of morceaux) {
    const xml = readFileSync(join(dist, new URL(url).pathname), 'utf8');
    for (const [, loc] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      total++;
      if (!canoniques.has(loc)) signaler('sitemap', `${loc} n'est la canonique d'aucune page`);
      if (/\/(404|design|en)(\/|$)/.test(new URL(loc).pathname))
        signaler('sitemap', `${loc} ne doit pas être annoncée`);
    }
  }
  if (total === 0) signaler('sitemap', 'aucune adresse');
}

const robots = join(dist, 'robots.txt');
if (!existsSync(robots)) signaler('robots.txt', 'absent');

if (erreurs.length) {
  console.error(`Référencement : ${erreurs.length} problème(s)\n- ${erreurs.join('\n- ')}`);
  process.exit(1);
}
console.log(`Référencement : ${canoniques.size} pages vérifiées, aucun problème.`);
