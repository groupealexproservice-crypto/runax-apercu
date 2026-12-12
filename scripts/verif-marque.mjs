#!/usr/bin/env node
/**
 * Vérifications de marque et de contenu, exécutées par `npm run verif` (et par `npm run qualite`).
 * 1. Le logo officiel est identique au fichier fourni (empreinte SHA-256).
 * 2. Aucun terme interdit par la consigne éditoriale n'apparaît dans le code publié.
 * 3. Le prix de l'abonnement reste 35 $ CA HT.
 * Le script ne lit que le dépôt ; il ne contacte aucun service.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = 'public/marque/runax-logo-officiel.svg';
const EMPREINTE_LOGO = 'b039b1132ffd9dc38e2afbf73b2b5ec1c94ebd87a5f2919ccb18132fbe80e884';

/** Termes interdits dans le site publié (comparaison sans accents ni casse). */
const TERMES_INTERDITS = [
  'olympique',
  'mediterranee',
  'malek',
  'fondateur',
  '20 fois champion',
  'champion de la mediterranee',
];

const DOSSIERS = ['app', 'components', 'lib', 'messages'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.json', '.css', '.mjs']);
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

// 1. Logo
const empreinte = createHash('sha256')
  .update(readFileSync(join(racine, LOGO)))
  .digest('hex');
if (empreinte !== EMPREINTE_LOGO) {
  erreurs.push(`Logo modifié : ${LOGO} (SHA-256 ${empreinte}, attendu ${EMPREINTE_LOGO}).`);
} else {
  console.log('Logo officiel : empreinte conforme.');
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

if (erreurs.length > 0) {
  console.error('\nÉchec des vérifications de marque :');
  for (const e of erreurs) console.error(` - ${e}`);
  process.exit(1);
}
console.log('Vérifications de marque : OK.');
