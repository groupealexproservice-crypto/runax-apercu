/**
 * Préchargé dans un serveur d'essai (NODE_OPTIONS=--import) : arrête une lecture du stockage, désignée par son rang, jusqu'à
 * ce que l'essai la laisse repartir. Un retrait se place ainsi à un instant choisi d'une vraie requête, sans rien changer au
 * produit. Le dossier ESSAI_BARRIERE sert de télécommande :
 * - « consigne », écrit par l'essai : numéro de la demande, puis rang de la lecture à arrêter ;
 * - « arret-<numéro> », écrit ici quand cette lecture est atteinte ; « reprise-<numéro> », écrit par l'essai.
 */
import { existsSync, promises as fs, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const dossier = process.env.ESSAI_BARRIERE ?? '';
const donnees = resolve(process.env.RUNAX_DATA_DIR ?? '', 'donnees.json');
let demande = '';
let lectures = 0;

async function passage() {
  if (!existsSync(join(dossier, 'consigne'))) return;
  const [numero = '', rang] = readFileSync(join(dossier, 'consigne'), 'utf8').split(' ');
  if (numero !== demande) [demande, lectures] = [numero, 0];
  lectures += 1;
  if (lectures !== Number(rang)) return;
  writeFileSync(join(dossier, `arret-${numero}`), '');
  while (!existsSync(join(dossier, `reprise-${numero}`))) await new Promise((suite) => setTimeout(suite, 5));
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
