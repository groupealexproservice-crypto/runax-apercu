/**
 * Répétition de la migration sur des données fictives (A2.5), deux fois de suite, par les commandes mêmes qu'une
 * personne lancerait (docs/migration-donnees.md). Aucune donnée réelle : les données viennent du générateur.
 *
 *   RUNAX_REPETITION_DATABASE_URL=postgresql://…/postgres npm run donnees:repetition
 *
 * La chaîne désigne une base d'administration (souvent « postgres ») d'un serveur local ou de la CI. Pour chaque
 * répétition, le script crée une base runax_repetition_<n> (il refuse si elle existe déjà), applique les migrations,
 * génère les données fictives, les analyse, les importe, vérifie qu'un second import est refusé, les rend au fichier et
 * compare toutes les empreintes. Les deux répétitions doivent donner la même empreinte. Les bases créées sont supprimées
 * à la fin, et seulement elles. La chaîne de connexion n'est jamais affichée.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';

const ADMIN = process.env.RUNAX_REPETITION_DATABASE_URL?.trim();
const REPETITIONS = 2;

if (!ADMIN) {
  console.error('RUNAX_REPETITION_DATABASE_URL est absente : aucun serveur PostgreSQL pour la répétition.');
  process.exit(1);
}

/** Même serveur, autre base : seul le nom de base de la chaîne change (ajout textuel, comme pour les sockets locaux). */
function urlDeBase(url, nom) {
  const morceaux = /^(postgres(?:ql)?:\/\/[^/]*\/)([^?]*)(.*)$/.exec(url);
  if (!morceaux) throw new Error('Chaîne de connexion non reconnue (postgresql://…/base attendu).');
  return `${morceaux[1]}${nom}${morceaux[3]}`;
}

async function administrer(sql) {
  const client = new pg.Client({ connectionString: ADMIN });
  await client.connect();
  try {
    return await client.query(sql);
  } finally {
    await client.end();
  }
}

function lancer(etape, commande, args, env, codeAttendu = 0) {
  const resultat = spawnSync(commande, args, { env: { ...process.env, ...env }, encoding: 'utf8' });
  const sortie = `${resultat.stdout ?? ''}${resultat.stderr ?? ''}`;
  if (resultat.status !== codeAttendu) {
    console.error(sortie);
    throw new Error(`${etape} : code ${resultat.status}, ${codeAttendu} attendu.`);
  }
  return sortie;
}

function empreinte(etape, sortie) {
  const trouvee = /Empreinte globale : ([0-9a-f]{64})/.exec(sortie)?.[1];
  if (!trouvee) throw new Error(`${etape} : aucune empreinte globale dans la sortie.`);
  return trouvee;
}

const CLI = ['--import', './scripts/chargeur-ts.mjs', 'scripts/migrer-donnees.ts'];

async function repeter(numero) {
  const base = `runax_repetition_${numero}`;
  const existe = await administrer(`SELECT 1 FROM pg_database WHERE datname = '${base}'`);
  if (existe.rowCount > 0) throw new Error(`La base ${base} existe déjà : supprimez-la vous-même avant de relancer.`);
  const dossier = mkdtempSync(path.join(tmpdir(), `runax-repetition-${numero}-`));
  await administrer(`CREATE DATABASE ${base}`);
  const debut = Date.now();
  try {
    const env = { RUNAX_DATABASE_URL: urlDeBase(ADMIN, base) };
    lancer('migrations du schéma', process.execPath, ['scripts/db-migrer.mjs'], env);
    const source = path.join(dossier, 'source');
    const retour = path.join(dossier, 'retour');
    const empreintes = {
      generees: empreinte(
        'fictives',
        lancer('fictives', process.execPath, [...CLI, 'fictives', '--cible', source], env),
      ),
    };
    const analyse = lancer('analyser', process.execPath, [...CLI, 'analyser', '--source', source], env);
    if (!analyse.includes('Aucun problème')) throw new Error("analyser : l'analyse relève des problèmes.");
    empreintes.importees = empreinte(
      'importer',
      lancer('importer', process.execPath, [...CLI, 'importer', '--source', source, '--base', base], env),
    );
    const second = lancer(
      'second import',
      process.execPath,
      [...CLI, 'importer', '--source', source, '--base', base],
      env,
      1,
    );
    if (!second.includes('contient déjà des données')) throw new Error('second import : refus attendu non constaté.');
    empreintes.exportees = empreinte(
      'exporter',
      lancer('exporter', process.execPath, [...CLI, 'exporter', '--base', base, '--cible', retour], env),
    );
    empreintes.fichierRelu = empreinte(
      'empreinte du fichier',
      lancer('empreinte', process.execPath, [...CLI, 'empreinte', '--source', retour], env),
    );
    empreintes.baseRelue = empreinte(
      'empreinte de la base',
      lancer('empreinte', process.execPath, [...CLI, 'empreinte', '--base', base], env),
    );
    const valeurs = new Set(Object.values(empreintes));
    if (valeurs.size !== 1) throw new Error(`Empreintes différentes : ${JSON.stringify(empreintes)}`);
    const duree = ((Date.now() - debut) / 1000).toFixed(1);
    console.log(
      `Répétition ${numero} : 5 empreintes identiques (${[...valeurs][0]}), second import refusé, ${duree} s.`,
    );
    return [...valeurs][0];
  } finally {
    rmSync(dossier, { recursive: true, force: true });
    await administrer(`DROP DATABASE IF EXISTS ${base} WITH (FORCE)`);
  }
}

try {
  const resultats = [];
  for (let numero = 1; numero <= REPETITIONS; numero++) resultats.push(await repeter(numero));
  if (new Set(resultats).size !== 1) throw new Error('Les deux répétitions ne donnent pas la même empreinte.');
  console.log(`Répétition de la migration réussie ${REPETITIONS} fois, avec la même empreinte.`);
} catch (erreur) {
  console.error(`Répétition en échec : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
  process.exitCode = 1;
}
