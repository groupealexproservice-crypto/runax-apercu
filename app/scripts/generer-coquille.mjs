// Génère web/sw-fichiers.js : la liste de tous les fichiers de l'application à garder hors ligne,
// et une version calculée sur leur contenu (le cache change dès qu'un fichier change).
// À relancer après chaque modification de web/ ou shared/ (le test « coquille hors ligne » le vérifie).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function listerFichiers() {
  const out = [];
  const parcourir = (dossier, prefixe) => {
    for (const nom of readdirSync(dossier).sort()) {
      const complet = path.join(dossier, nom);
      if (statSync(complet).isDirectory()) parcourir(complet, `${prefixe}${nom}/`);
      else if (!['sw.js', 'sw-fichiers.js'].includes(nom) && !nom.endsWith('.md') && nom !== 'LICENSE') out.push(`${prefixe}${nom}`);
    }
  };
  parcourir(path.join(RACINE, 'web'), '');
  parcourir(path.join(RACINE, 'shared'), 'shared/');
  return out;
}

export function contenuCoquille() {
  const fichiers = listerFichiers();
  const h = createHash('sha256');
  for (const f of fichiers) h.update(f).update(readFileSync(path.join(RACINE, f.startsWith('shared/') ? '' : 'web', f)));
  return `// Fichier généré par scripts/generer-coquille.mjs : ne pas modifier à la main.\nself.RUNAX_VERSION = 'runax-${h.digest('hex').slice(0, 12)}';\nself.RUNAX_FICHIERS = ${JSON.stringify(['./', ...fichiers], null, 1)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(path.join(RACINE, 'web', 'sw-fichiers.js'), contenuCoquille());
  console.log(`${listerFichiers().length} fichiers listés dans web/sw-fichiers.js`);
}
