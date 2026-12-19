#!/usr/bin/env node
/**
 * Produit les icônes de l'application installable (A5) à partir du symbole du logo officiel : `npm run icones`.
 *
 * 1. Le logo officiel est vérifié par son empreinte SHA-256 : un logo modifié arrête tout.
 * 2. Son symbole (cercle et croisement) est posé sur le fond graphite de la charte, en deux formes (scripts/marque.mjs).
 * 3. Chaque icône est rendue en PNG avec sharp (installé avec Next.js), au double de sa taille puis réduite.
 *
 * Les fichiers produits sont versionnés ; `npm run verif` contrôle leur présence, leur format et leurs dimensions.
 * Rien n'est téléchargé et aucun autre visuel n'est utilisé.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMPREINTE_LOGO, ICONES, LOGO, dimensionsPng, svgIcone, symboleDuLogo } from './marque.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');

const octetsLogo = readFileSync(join(racine, LOGO));
const empreinte = createHash('sha256').update(octetsLogo).digest('hex');
if (empreinte !== EMPREINTE_LOGO) {
  console.error(`Logo officiel modifié (SHA-256 ${empreinte}) : aucune icône produite.`);
  process.exit(1);
}

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('Le module sharp est introuvable : il est installé avec Next.js par `npm ci`.');
  process.exit(1);
}

const symbole = symboleDuLogo(octetsLogo.toString('utf8'));
for (const icone of ICONES) {
  const svg = svgIcone(symbole, icone);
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
