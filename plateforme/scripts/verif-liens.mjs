/** Vérifie que chaque lien interne du site construit mène à une page ou à un fichier existant. */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const pages = (dossier) =>
  readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory()
      ? pages(chemin)
      : chemin.endsWith('.html')
        ? [chemin]
        : [];
  });

const existe = (chemin) => {
  const propre = decodeURIComponent(chemin.split('#')[0].split('?')[0]);
  if (propre === '/' || propre === '') return existsSync(join(DIST, 'index.html'));
  const base = join(DIST, propre);
  return [base, `${base}.html`, join(base, 'index.html')].some(
    (c) => existsSync(c) && statSync(c).isFile(),
  );
};

const morts = [];
for (const page of pages(DIST)) {
  const html = readFileSync(page, 'utf8');
  for (const [, attribut, valeur] of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
    if (!valeur.startsWith('/') || valeur.startsWith('//')) continue;
    if (!existe(valeur)) morts.push(`${page} : ${attribut}="${valeur}"`);
  }
}
if (morts.length) {
  console.error(`Liens morts : ${morts.length}`);
  for (const m of morts) console.error(`  ${m}`);
  process.exit(1);
}
console.log('Liens internes : aucun lien mort.');
