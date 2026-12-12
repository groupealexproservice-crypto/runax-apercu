/**
 * Vérification de marque et d'offre, bloquante en CI.
 * Cherche dans les sources et dans le site construit les mentions interdites par le brief
 * (sections 2, 3 et 9.7) et vérifie que le logo officiel est intact.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const LOGO = 'public/logo/runax-logo-officiel.svg';
const EMPREINTE_LOGO = 'b039b1132ffd9dc38e2afbf73b2b5ec1c94ebd87a5f2919ccb18132fbe80e884';

const interdits = [
  { motif: /olympi/i, raison: 'Jamais « olympique »' },
  { motif: /m[ée]diterran/i, raison: 'Jamais « champion de la Méditerranée »' },
  { motif: /malek/i, raison: "Jamais d'autre prénom" },
  {
    motif: /fondat(eur|rice)|founder|\bCEO\b|cr[ée]ateur de runax/i,
    raison: 'Titre : « Athlète et coach » seulement',
  },
  {
    motif: /(?<![\d,.])(49|109|129|199)\s?\$|\$\s?(49|109|129|199)(?![\d,.])|19[,.]98/,
    raison: 'Ancienne offre',
  },
  { motif: /lorem ipsum/i, raison: 'Texte provisoire non étiqueté' },
];

const extensions = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.md',
  '.mdx',
  '.json',
  '.html',
  '.xml',
  '.txt',
  '.css',
  '.js',
  '.mjs',
]);
const ignorer = new Set(['node_modules', '.astro', 'playwright-report', 'test-results']);

function fichiers(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier).flatMap((nom) => {
    if (ignorer.has(nom)) return [];
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return extensions.has(extname(nom)) ? [chemin] : [];
  });
}

const erreurs = [];
for (const fichier of [...fichiers('src'), ...fichiers('dist')]) {
  const lignes = readFileSync(fichier, 'utf8').split('\n');
  lignes.forEach((ligne, i) => {
    for (const { motif, raison } of interdits) {
      if (motif.test(ligne)) erreurs.push(`${fichier}:${i + 1} : ${raison}`);
    }
  });
}

const empreinte = createHash('sha256').update(readFileSync(LOGO)).digest('hex');
if (empreinte !== EMPREINTE_LOGO)
  erreurs.push(`${LOGO} : le logo officiel a été modifié (${empreinte})`);

if (erreurs.length > 0) {
  console.error(`Vérification de marque : ${erreurs.length} problème(s)`);
  for (const e of erreurs) console.error(`  ${e}`);
  process.exit(1);
}
console.log('Vérification de marque : aucun problème.');
