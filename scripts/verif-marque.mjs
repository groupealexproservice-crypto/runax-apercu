#!/usr/bin/env node
/**
 * Vérifications de marque et de contenu, exécutées par `npm run verif` (et par `npm run qualite`).
 * 1. Le logo officiel est le fichier validé, à l'octet près (SHA-256), et tout ce qui en est tiré (tracés de l'interface,
 *    page hors ligne, icône du site) est ce que produit `npm run icones`, sans retouche à la main.
 * 2. Aucun terme interdit par la consigne éditoriale n'apparaît dans le code publié, ni dans les brouillons juridiques
 *    (docs/juridique, en français et en anglais), qui seront publiés après relecture, ni dans les procédures de
 *    l'équipe (docs/procedures).
 * 3. Les quatre prix du catalogue restent 0 $, 14,99 $, 29,99 $ et 35 $ CA HT.
 * 4. public/ ne contient que les fichiers permis (scripts/marque.mjs), et les icônes de l'application installable sont
 *    des PNG aux dimensions attendues (produites par `npm run icones`).
 * Le script ne lit que le dépôt ; il ne contacte aucun service.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dimensionsPng,
  EMPREINTE_LOGO,
  FICHIERS_PUBLICS,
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

/** Termes interdits dans le site publié (comparaison sans accents ni casse), avec leurs équivalents anglais. */
const TERMES_INTERDITS = [
  'olympique',
  'mediterranee',
  'malek',
  'fondateur',
  '20 fois champion',
  'champion de la mediterranee',
  'olympic',
  'mediterranean',
  'founder',
  '20 times champion',
];

const DOSSIERS = ['app', 'components', 'lib', 'messages', 'public', 'docs/juridique', 'docs/procedures'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.json', '.css', '.mjs', '.html', '.js', '.md']);
const IGNORES = new Set(['verif-marque.mjs']);

const erreurs = [];

function normaliser(texte) {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function fichiers(dossier) {
  const liste = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      if (nom === 'node_modules' || nom === '.next') continue;
      liste.push(...fichiers(chemin));
    } else if (EXTENSIONS.has(nom.slice(nom.lastIndexOf('.'))) && !IGNORES.has(nom)) {
      liste.push(chemin);
    }
  }
  return liste;
}

// 1. Logo officiel et ce qui en est tiré
const octetsLogo = readFileSync(join(racine, LOGO_OFFICIEL));
if (createHash('sha256').update(octetsLogo).digest('hex') !== EMPREINTE_LOGO) {
  erreurs.push(`${LOGO_OFFICIEL} n'est plus le logo validé (empreinte SHA-256 différente).`);
} else {
  const logo = octetsLogo.toString('utf8');
  const pageHorsLigne = readFileSync(join(racine, PAGE_HORS_LIGNE), 'utf8');
  const attendus = [
    [MODULE_LOGO, moduleDuLogo(logo)],
    [PAGE_HORS_LIGNE, pageAvecLogo(pageHorsLigne, logo)],
    [ICONE_SITE.chemin, svgIcone(symboleDuLogo(logo), ICONE_SITE)],
  ];
  const differents = attendus.filter(([chemin, texte]) => readFileSync(join(racine, chemin), 'utf8') !== texte);
  for (const [chemin] of differents) erreurs.push(`Différent du logo officiel : ${chemin} (npm run icones).`);
  if (differents.length === 0)
    console.log('Logo officiel, tracés de l’interface, page hors ligne et icône : conformes.');
}

// 2. Termes interdits
let nbFichiers = 0;
for (const dossier of DOSSIERS) {
  for (const fichier of fichiers(join(racine, dossier))) {
    nbFichiers++;
    const texte = normaliser(readFileSync(fichier, 'utf8'));
    for (const terme of TERMES_INTERDITS) {
      if (texte.includes(terme)) {
        erreurs.push(`Terme interdit « ${terme} » dans ${relative(racine, fichier)}.`);
      }
    }
  }
}
console.log(`Termes interdits : ${nbFichiers} fichiers analysés.`);

// 3. Prix
const taxes = readFileSync(join(racine, 'lib/domain/taxes.ts'), 'utf8');
if (!/PRIX_ABONNEMENT_HT_CENTS\s*=\s*3500\b/.test(taxes)) {
  erreurs.push('Le prix HT de l’abonnement n’est plus 35 $ (lib/domain/taxes.ts).');
} else {
  console.log('Prix : 35 $ CA HT conforme.');
}
const catalogue = readFileSync(join(racine, 'lib/domain/catalogue-offres.ts'), 'utf8');
const prixCatalogue = [
  ['free: 0', /free:\s*0\b/],
  ['plus: 1499', /plus:\s*1499\b/],
  ['performance: 2999', /performance:\s*2999\b/],
  ['human-coach: PRIX_ABONNEMENT_HT_CENTS', /'human-coach':\s*PRIX_ABONNEMENT_HT_CENTS/],
];
for (const [libelle, motif] of prixCatalogue) {
  if (!motif.test(catalogue))
    erreurs.push(`Le catalogue n’a plus le prix ${libelle} (lib/domain/catalogue-offres.ts).`);
}
if (prixCatalogue.every(([, motif]) => motif.test(catalogue))) {
  console.log('Prix : catalogue FREE 0 $, PLUS 14,99 $, PERFORMANCE 29,99 $, HUMAN COACH 35 $ CA HT conforme.');
}

// 4. Fichiers publics et icônes de l'application installable
function tousLesFichiers(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? tousLesFichiers(chemin) : [chemin];
  });
}
const permis = new Set(FICHIERS_PUBLICS);
const publics = tousLesFichiers(join(racine, 'public')).map((chemin) => relative(racine, chemin).split(sep).join('/'));
for (const fichier of publics) {
  if (!permis.has(fichier)) {
    erreurs.push(`Fichier non prévu dans public/ : ${fichier} (liste des fichiers permis : scripts/marque.mjs).`);
  }
}
for (const fichier of FICHIERS_PUBLICS) {
  if (!publics.includes(fichier)) erreurs.push(`Fichier attendu absent : ${fichier}.`);
}
for (const icone of ICONES) {
  let dimensions = null;
  try {
    dimensions = dimensionsPng(readFileSync(join(racine, icone.chemin)));
  } catch {
    // Fichier absent : signalé ci-dessous.
  }
  if (dimensions?.largeur !== icone.taille || dimensions.hauteur !== icone.taille) {
    erreurs.push(
      `Icône absente ou de mauvaise taille : ${icone.chemin} (${icone.taille} × ${icone.taille} attendu ; npm run icones).`,
    );
  }
}
console.log(`Fichiers publics : ${publics.length} fichiers permis ; icônes : ${ICONES.length} contrôlées.`);

if (erreurs.length > 0) {
  console.error('\nÉchec des vérifications de marque :');
  for (const e of erreurs) console.error(` - ${e}`);
  process.exit(1);
}
console.log('Vérifications de marque : OK.');
