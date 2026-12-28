#!/usr/bin/env node
/**
 * Produit, depuis le logo officiel, tout ce qui en est tiré : `npm run icones`.
 *
 * 1. L'empreinte du fichier d'origine est vérifiée : si elle diffère, rien n'est produit.
 * 2. Ses tracés sont écrits pour l'interface (lib/ecosysteme/logo-officiel.ts) et dans la page hors ligne.
 * 3. Son symbole est posé sur le fond graphite de la charte : icône du site en SVG (app/icon.svg), puis icônes de
 *    l'application installable en PNG, rendues avec sharp (installé avec Next.js) au double de leur taille puis réduites.
 *
 * Les fichiers produits sont versionnés ; `npm run verif` les compare au fichier d'origine. Rien n'est téléchargé et
 * aucun autre visuel n'est utilisé.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dimensionsPng,
  EMPREINTE_LOGO,
  ICONE_SITE,
  ICONES,
  LOGO_OFFICIEL,
  MODULE_LOGO,
  moduleDuLogo,
  PAGE_HORS_LIGNE,
  pageAvecLogo,
  svgIcone,
  symboleDuLogo,
} from './marque.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('Le module sharp est introuvable : il est installé avec Next.js par `npm ci`.');
  process.exit(1);
}

const octetsLogo = readFileSync(join(racine, LOGO_OFFICIEL));
if (createHash('sha256').update(octetsLogo).digest('hex') !== EMPREINTE_LOGO) {
  console.error(`${LOGO_OFFICIEL} n'est pas le logo validé : rien n'est produit.`);
  process.exit(1);
}
const logo = octetsLogo.toString('utf8');

function ecrire(chemin, contenu) {
  mkdirSync(dirname(join(racine, chemin)), { recursive: true });
  writeFileSync(join(racine, chemin), contenu);
  console.log(`${chemin} : ${Buffer.byteLength(contenu)} octets.`);
}

ecrire(MODULE_LOGO, moduleDuLogo(logo));
ecrire(PAGE_HORS_LIGNE, pageAvecLogo(readFileSync(join(racine, PAGE_HORS_LIGNE), 'utf8'), logo));

const symbole = symboleDuLogo(logo);
ecrire(ICONE_SITE.chemin, svgIcone(symbole, ICONE_SITE));

for (const icone of ICONES) {
  // 72 points par pouce donnent 140 pixels pour la boîte de 140 unités : rendu au double, puis réduction.
  const densite = Math.round(((72 * icone.taille) / 140) * 2);
  const png = await sharp(Buffer.from(svgIcone(symbole, icone)), { density: densite })
    .resize(icone.taille, icone.taille)
    .png({ compressionLevel: 9 })
    .toBuffer();
  const dimensions = dimensionsPng(png);
  if (dimensions?.largeur !== icone.taille || dimensions.hauteur !== icone.taille) {
    console.error(`Dimensions inattendues pour ${icone.chemin}.`);
    process.exit(1);
  }
  ecrire(icone.chemin, png);
}
