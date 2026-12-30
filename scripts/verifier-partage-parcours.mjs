#!/usr/bin/env node
/**
 * Partage des parcours navigateur : preuve que les parties réunies rejouent la liste complète, sans oubli ni doublon.
 *
 *   node scripts/verifier-partage-parcours.mjs                      la copie de travail, telle qu'elle est
 *   node scripts/verifier-partage-parcours.mjs --commit <sha>       la source exacte d'un commit, posée dans un dossier jetable
 *
 *   --parties <n>            nombre de parties (défaut : 2, comme docs/operations/ci-partage-parcours-postgres.diff)
 *   --json <fichier>         écrit aussi le relevé : listes, empreintes, écarts
 *
 * Rien n'est joué : Playwright donne seulement ses listes (`--list`), avec les réglages PostgreSQL de l'intégration continue.
 * Ni navigateur, ni serveur, ni base. Les parcours sont comparés par leur nom entier (gabarit, fichier, titre), pas par leur
 * ligne : déplacer un parcours dans son fichier ne change pas l'empreinte, en ajouter un la change.
 *
 * Le script relit aussi le changement préparé du workflow : il doit toujours s'appliquer, et couper en autant de parties.
 *
 * Code de sortie : 0 si chaque parcours est dans une partie et une seule, et si le changement préparé s'applique ; 1 sinon.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIFF = 'docs/operations/ci-partage-parcours-postgres.diff';

/** Réglages du job « Parcours navigateur sur PostgreSQL ». La base n'est pas ouverte : une liste ne joue rien. */
const REGLAGES = {
  RUNAX_STOCKAGE: 'postgres',
  RUNAX_DATABASE_URL: 'postgres://postgres@localhost:5432/runax_e2e',
  RUNAX_EXIGER_POSTGRES: '1',
};

/** Noms entiers des parcours d'un rapport JSON de Playwright : « [gabarit] fichier › groupe › titre ». */
export function lireListe(rapport) {
  if (rapport.errors?.length > 0) {
    throw new Error(`Playwright n’a pas pu lire les parcours :\n${rapport.errors.map((e) => e.message).join('\n')}`);
  }
  const noms = [];
  const parcourir = (suite, groupes) => {
    for (const { title, tests } of suite.specs ?? []) {
      for (const { projectName } of tests) noms.push(`[${projectName}] ${[...groupes, title].join(' › ')}`);
    }
    for (const enfant of suite.suites ?? []) parcourir(enfant, [...groupes, enfant.title]);
  };
  for (const fichier of rapport.suites) parcourir(fichier, [fichier.file ?? fichier.title]);
  return noms.sort();
}

/** Empreinte d'une liste : la même quel que soit l'ordre, une autre dès qu'un nom change. */
export function empreinte(noms) {
  return createHash('sha256')
    .update([...noms].sort().join('\n'))
    .digest('hex');
}

/** Compare la liste complète et les parties : ce qui manque, ce qui revient plusieurs fois, ce qui est en trop. */
export function comparer(complete, parties) {
  const compte = new Map();
  for (const nom of parties.flat()) compte.set(nom, (compte.get(nom) ?? 0) + 1);
  const attendus = new Set(complete);
  return {
    manquants: complete.filter((nom) => !compte.has(nom)),
    doublons: [...compte].filter(([, fois]) => fois > 1).map(([nom]) => nom),
    surplus: [...compte.keys()].filter((nom) => !attendus.has(nom)),
  };
}

/** Nombre de parties que le changement préparé donne au workflow, ou null s'il n'en dit rien de clair. */
export function partiesDuDiff(diff) {
  const ajoutees = diff.split('\n').filter((ligne) => ligne.startsWith('+'));
  const matrice = ajoutees.map((ligne) => /partie: \[([\d, ]+)\]/.exec(ligne)?.[1]).find(Boolean);
  const partage = ajoutees.map((ligne) => /--shard=\$\{\{ matrix\.partie \}\}\/(\d+)/.exec(ligne)?.[1]).find(Boolean);
  if (matrice === undefined || partage === undefined) return null;
  const rangs = matrice.split(',').map(Number);
  const attendus = Array.from({ length: Number(partage) }, (_, rang) => rang + 1);
  return JSON.stringify(rangs) === JSON.stringify(attendus) ? rangs.length : null;
}

function executer(dossier, commande, args, env = {}) {
  const { status, stdout, stderr, error } = spawnSync(commande, args, {
    cwd: dossier,
    env: { ...process.env, ...env },
    maxBuffer: 1 << 29,
  });
  return { code: error ? -1 : status, sortie: stdout, erreurs: `${error?.message ?? ''}${stderr ?? ''}` };
}

/** Une liste de Playwright dans ce dossier : tout, ou une partie. */
function lister(dossier, partie) {
  const cli = path.join(dossier, 'node_modules', '@playwright', 'test', 'cli.js');
  const { code, sortie, erreurs } = executer(
    dossier,
    process.execPath,
    [cli, 'test', '--list', '--reporter=json', ...(partie ? [`--shard=${partie}`] : [])],
    { ...REGLAGES, PLAYWRIGHT_JSON_OUTPUT_NAME: '', PLAYWRIGHT_JSON_OUTPUT_FILE: '' },
  );
  let rapport;
  try {
    rapport = JSON.parse(sortie.toString('utf8'));
  } catch {
    throw new Error(
      `Playwright n’a donné aucune liste (code ${code}).\n${`${sortie}\n${erreurs}`.trim().slice(-1500)}`,
    );
  }
  return lireListe(rapport);
}

/** Le changement préparé s'applique-t-il au workflow de ce dossier ? Rien n'est modifié. */
export function controlerDiff(dossier, diff = path.join(RACINE, DIFF)) {
  // Un dossier jetable posé dans un dépôt ne doit pas être pris pour une partie de ce dépôt.
  const { code, erreurs } = executer(dossier, 'git', ['apply', '--check', diff], {
    GIT_CEILING_DIRECTORIES: path.dirname(path.resolve(dossier)),
  });
  return { applicable: code === 0, parties: partiesDuDiff(readFileSync(diff, 'utf8')), erreur: erreurs.trim() };
}

/** Listes, empreintes et écarts d'un dossier qui contient les parcours et leurs dépendances. */
export function verifierPartage(dossier, parties = 2) {
  const complete = lister(dossier);
  const listes = Array.from({ length: parties }, (_, rang) => lister(dossier, `${rang + 1}/${parties}`));
  const decrire = (nom, noms) => ({ nom, parcours: noms.length, empreinte: empreinte(noms) });
  return {
    listes: [
      decrire('complète', complete),
      ...listes.map((noms, rang) => decrire(`partie ${rang + 1}/${parties}`, noms)),
      decrire('parties réunies', listes.flat()),
    ],
    ...comparer(complete, listes),
  };
}

export const partageExact = ({ listes, manquants, doublons, surplus }) =>
  (listes[0]?.parcours ?? 0) > 0 && manquants.length + doublons.length + surplus.length === 0;

/** Source exacte d'un commit dans un dossier jetable, avec les dépendances d'ici : elles doivent être les mêmes. */
function poserCommit(commit) {
  const lu = executer(RACINE, 'git', ['rev-parse', '--verify', `${commit}^{commit}`]);
  if (lu.code !== 0) throw new Error(`--commit attend un commit de ce dépôt : ${commit}`);
  const sha = lu.sortie.toString().trim();
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-partage-'));
  const archive = executer(RACINE, 'git', ['archive', '--format=tar', sha]);
  const extraite = spawnSync('tar', ['-x', '-C', dossier], { input: archive.sortie });
  if (archive.code !== 0 || extraite.status !== 0) throw new Error('git archive a échoué.');
  const verrou = (racine) => readFileSync(path.join(racine, 'package-lock.json'), 'utf8');
  if (verrou(dossier) !== verrou(RACINE)) {
    rmSync(dossier, { recursive: true, force: true });
    throw new Error(`Les dépendances de ${sha.slice(0, 8)} ne sont pas celles d’ici : jouez ce script dans sa copie.`);
  }
  symlinkSync(path.join(RACINE, 'node_modules'), path.join(dossier, 'node_modules'), 'dir');
  return { sha, dossier };
}

export function rendre(releve) {
  const ecarts = [
    ['Manquants', releve.manquants],
    ['Doublons', releve.doublons],
    ['Surplus', releve.surplus],
  ];
  return [
    `Partage des parcours, réglages PostgreSQL, ${releve.version}`,
    ...releve.listes.map(
      ({ nom, parcours, empreinte: sha }) => `  ${nom.padEnd(16)} ${String(parcours).padStart(5)}  sha256 ${sha}`,
    ),
    ...ecarts.map(([nom, noms]) => `  ${nom.padEnd(16)} ${String(noms.length).padStart(5)}`),
    ...ecarts.flatMap(([nom, noms]) => noms.slice(0, 20).map((parcours) => `    ${nom.toLowerCase()} : ${parcours}`)),
    `  Changement préparé du workflow : ${
      releve.workflow.applicable
        ? `s’applique, en ${releve.workflow.parties ?? '?'} parties`
        : `ne s’applique plus\n${releve.workflow.erreur}`
    }`,
    releve.exact ? 'Partage exact.' : 'Partage à refuser.',
  ].join('\n');
}

function principal() {
  const { values: options } = parseArgs({
    options: { commit: { type: 'string' }, parties: { type: 'string', default: '2' }, json: { type: 'string' } },
  });
  const parties = Number(options.parties);
  if (!Number.isInteger(parties) || parties < 2) throw new Error('--parties attend un entier, 2 ou plus.');
  if (!existsSync(path.join(RACINE, 'node_modules'))) throw new Error('Installez d’abord les dépendances : npm ci.');
  const pose = options.commit === undefined ? null : poserCommit(options.commit);
  try {
    const dossier = pose?.dossier ?? RACINE;
    const partage = verifierPartage(dossier, parties);
    const workflow = controlerDiff(dossier);
    const releve = {
      version: pose ? `commit ${pose.sha}` : 'copie de travail',
      ...partage,
      workflow,
      exact: partageExact(partage) && workflow.applicable && workflow.parties === parties,
    };
    console.log(rendre(releve));
    if (options.json) writeFileSync(options.json, `${JSON.stringify(releve, null, 2)}\n`);
    process.exitCode = releve.exact ? 0 : 1;
  } finally {
    if (pose) rmSync(pose.dossier, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    principal();
  } catch (erreur) {
    console.error(erreur.message);
    process.exitCode = 1;
  }
}
