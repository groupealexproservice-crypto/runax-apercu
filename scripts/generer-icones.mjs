#!/usr/bin/env node
/**
 * Produit l'icône du site et celles de l'application installable (A5) : `npm run icones`.
 *
 * 1. Le symbole (initiales et trait, scripts/marque.mjs) est posé sur le fond graphite de la charte, en deux formes.
 * 2. L'icône du site est écrite en SVG (app/icon.svg).
 * 3. Les autres sont rendues en PNG avec sharp (installé avec Next.js), au double de leur taille puis réduites.
 *
 * Les fichiers produits sont versionnés ; `npm run verif` contrôle leur présence, leur format et leurs dimensions.
 * Rien n'est téléchargé et aucun autre visuel n'est utilisé.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONES, ICONE_SITE, dimensionsPng, svgIcone } from './marque.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('Le module sharp est introuvable : il est installé avec Next.js par `npm ci`.');
  process.exit(1);
}

const svgSite = svgIcone(ICONE_SITE);
writeFileSync(join(racine, ICONE_SITE.chemin), svgSite);
console.log(`${ICONE_SITE.chemin} : ${svgSite.length} octets.`);

for (const icone of ICONES) {
  const svg = svgIcone(icone);
  // 72 points par pouce donnent 140 pixels pour la boîte de 140 unités : rendu au double, puis réduction.
  const densite = Math.round(((72 * icone.taille) / 140) * 2);
  const png = await sharp(Buffer.from(svg), { density: densite })
    .resize(icone.taille, icone.taille)
    .png({ compressionLevel: 9 })
    .toBuffer();
  const dimensions = dimensionsPng(png);
  if (dimensions?.largeur !== icone.taille || dimensions.hauteur !== icone.taille) {
    console.error(`Dimensions inattendues pour ${icone.chemin}.`);
    process.exit(1);
  }
  mkdirSync(dirname(join(racine, icone.chemin)), { recursive: true });
  writeFileSync(join(racine, icone.chemin), png);
  console.log(`${icone.chemin} : ${icone.taille} × ${icone.taille}, ${png.length} octets.`);
}
