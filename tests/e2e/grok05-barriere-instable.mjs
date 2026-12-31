/**
 * Préchargé seulement par tests/e2e/grok05-sec-p0a-preuves.spec.ts.
 * Chaque lecture du stockage s'arrête jusqu'à ce que l'essai écrive `go-<n>`.
 * L'essai peut ainsi changer un accès à chaque passe, sans modifier le produit.
 */
import { existsSync, promises as fs, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const dossier = process.env.ESSAI_BARRIERE ?? '';
const donnees = resolve(process.env.RUNAX_DATA_DIR ?? '', 'donnees.json');
let lectures = 0;

async function passage() {
  if (!dossier || !existsSync(join(dossier, 'actif'))) return;
  lectures += 1;
  const n = lectures;
  writeFileSync(join(dossier, `pause-${n}`), '');
  while (!existsSync(join(dossier, `go-${n}`))) await new Promise((suite) => setTimeout(suite, 5));
}

const lireFichier = fs.readFile;
fs.readFile = async (chemin, ...reste) => {
  if (typeof chemin === 'string' && resolve(chemin) === donnees) await passage();
  return lireFichier.call(fs, chemin, ...reste);
};

const { Client } = createRequire(resolve('package.json'))('pg');
const demander = Client.prototype.query;
Client.prototype.query = function (texte, ...reste) {
  const lecture = typeof texte === 'string' && texte.startsWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  return lecture ? passage().then(() => demander.call(this, texte, ...reste)) : demander.call(this, texte, ...reste);
};
