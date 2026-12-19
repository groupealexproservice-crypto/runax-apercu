/**
 * Lancement de pg_dump et pg_restore (A3) sans exposer la chaîne de connexion.
 *
 * La chaîne RUNAX_DATABASE_URL n'est jamais passée en argument (visible dans la liste des processus) : elle est
 * découpée en variables libpq (PGHOST, PGPORT, PGUSER, PGDATABASE, PGSSLMODE…), et le mot de passe va dans un fichier
 * de mots de passe temporaire (droits 0600, effacé ensuite). Un paramètre inconnu est refusé plutôt qu'ignoré.
 * Les variables PG* déjà présentes dans l'environnement ne sont pas transmises : seule la chaîne compte.
 *
 * Les messages d'erreur des outils peuvent citer une valeur lue dans les données : seules les lignes d'erreur sont
 * gardées, sans détail (DETAIL, CONTEXT) ni valeur de clé, et tronquées.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ErreurSauvegarde, type Env } from './types';

export interface ConnexionAnalysee {
  hotes: string | null;
  ports: string | null;
  utilisateur: string | null;
  motDePasse: string | null;
  base: string | null;
  parametres: Record<string, string>;
}

const MOTIF_URL = /^postgres(?:ql)?:\/\/(?:([^@/?#]*)@)?([^/?#]*)(?:\/([^?#]*))?(?:\?([^#]*))?$/;

function decoder(texte: string): string {
  try {
    return decodeURIComponent(texte);
  } catch {
    throw new ErreurSauvegarde('Chaîne de connexion mal encodée (caractère % invalide).', 'configuration');
  }
}

/** Découpe une chaîne postgresql://utilisateur:motdepasse@hote:port/base?parametres (forme URI de libpq). */
export function analyserUrlPostgres(url: string): ConnexionAnalysee {
  const morceaux = MOTIF_URL.exec(url.trim());
  if (!morceaux) {
    throw new ErreurSauvegarde('Chaîne de connexion non reconnue (postgresql://…/base attendu).', 'configuration');
  }
  const [, infos, hotesBruts = '', baseBrute, requete] = morceaux;
  let utilisateur: string | null = null;
  let motDePasse: string | null = null;
  if (infos !== undefined) {
    const separateur = infos.indexOf(':');
    utilisateur = decoder(separateur === -1 ? infos : infos.slice(0, separateur)) || null;
    motDePasse = separateur === -1 ? null : decoder(infos.slice(separateur + 1));
  }
  const hotes: string[] = [];
  const ports: string[] = [];
  for (const element of hotesBruts.split(',')) {
    if (element === '') continue;
    const v6 = /^\[([^\]]+)\](?::(\d*))?$/.exec(element);
    const simple = /^([^:]*)(?::(\d*))?$/.exec(element);
    const correspondance = v6 ?? simple;
    if (!correspondance) throw new ErreurSauvegarde('Hôte non reconnu dans la chaîne de connexion.', 'configuration');
    hotes.push(decoder(correspondance[1] ?? ''));
    ports.push(correspondance[2] ?? '');
  }
  const parametres: Record<string, string> = {};
  for (const paire of (requete ?? '').split('&')) {
    if (paire === '') continue;
    const egal = paire.indexOf('=');
    const nom = decoder(egal === -1 ? paire : paire.slice(0, egal));
    parametres[nom] = decoder(egal === -1 ? '' : paire.slice(egal + 1));
  }
  return {
    hotes: hotes.length > 0 ? hotes.join(',') : null,
    ports: ports.some((p) => p !== '') ? ports.join(',') : null,
    utilisateur,
    motDePasse,
    base: baseBrute ? decoder(baseBrute) || null : null,
    parametres,
  };
}

/** Paramètres de requête traduits en variables libpq. */
const VARIABLES_LIBPQ: Record<string, string> = {
  host: 'PGHOST',
  hostaddr: 'PGHOSTADDR',
  port: 'PGPORT',
  user: 'PGUSER',
  sslmode: 'PGSSLMODE',
  sslrootcert: 'PGSSLROOTCERT',
  sslcert: 'PGSSLCERT',
  sslkey: 'PGSSLKEY',
  sslcrl: 'PGSSLCRL',
  sslnegotiation: 'PGSSLNEGOTIATION',
  channel_binding: 'PGCHANNELBINDING',
  connect_timeout: 'PGCONNECT_TIMEOUT',
  target_session_attrs: 'PGTARGETSESSIONATTRS',
  options: 'PGOPTIONS',
};

/** Paramètres propres au pilote Node (pg), sans équivalent libpq : traduits ou ignorés sans risque. */
const PARAMETRES_NODE = new Set(['ssl', 'uselibpqcompat', 'application_name']);

/** Échappe une valeur pour un fichier de mots de passe libpq (« \ » et « : »). */
export function echapperPgpass(valeur: string): string {
  return valeur.replaceAll('\\', '\\\\').replaceAll(':', '\\:');
}

export interface ConnexionLibpq {
  /** Environnement complet du processus outil. */
  env: Record<string, string>;
  /** Nom de la base visée. */
  base: string;
  /** Efface le fichier de mots de passe temporaire. */
  nettoyer(): Promise<void>;
}

/** Variables héritées sans risque (chemin des programmes, langue des messages, dossier temporaire). */
const HERITEES = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_MESSAGES', 'TMPDIR', 'SystemRoot'];

export async function preparerConnexionLibpq(
  url: string,
  nomApplication: string,
  envParent: Env = process.env,
): Promise<ConnexionLibpq> {
  const analyse = analyserUrlPostgres(url);
  const env: Record<string, string> = {};
  for (const nom of HERITEES) {
    const valeur = envParent[nom];
    if (valeur !== undefined) env[nom] = valeur;
  }
  if (analyse.hotes) env.PGHOST = analyse.hotes;
  if (analyse.ports) env.PGPORT = analyse.ports;
  if (analyse.utilisateur) env.PGUSER = analyse.utilisateur;
  let base = analyse.base;
  let motDePasse = analyse.motDePasse;
  for (const [nom, valeur] of Object.entries(analyse.parametres)) {
    const variable = VARIABLES_LIBPQ[nom];
    if (variable) {
      // « no-verify » est propre au pilote Node : pour libpq, c'est un chiffrement sans vérification (require).
      env[variable] = nom === 'sslmode' && valeur === 'no-verify' ? 'require' : valeur;
    } else if (nom === 'dbname') {
      base = valeur;
    } else if (nom === 'password') {
      motDePasse = valeur;
    } else if (PARAMETRES_NODE.has(nom)) {
      if (nom === 'ssl' && ['true', '1'].includes(valeur) && !('sslmode' in analyse.parametres)) {
        env.PGSSLMODE = 'require';
      }
    } else {
      throw new ErreurSauvegarde(
        `Paramètre de connexion non pris en charge par la sauvegarde : ${nom}.`,
        'configuration',
      );
    }
  }
  if (!base) throw new ErreurSauvegarde('La chaîne de connexion ne nomme aucune base.', 'configuration');
  env.PGDATABASE = base;
  env.PGAPPNAME = nomApplication;
  env.PGCONNECT_TIMEOUT ??= '10';
  let dossier: string | null = null;
  if (motDePasse) {
    dossier = await mkdtemp(path.join(tmpdir(), 'runax-pgpass-'));
    const fichier = path.join(dossier, 'pgpass');
    await writeFile(fichier, `*:*:*:*:${echapperPgpass(motDePasse)}\n`, { mode: 0o600, flag: 'wx' });
    env.PGPASSFILE = fichier;
  }
  return {
    env,
    base,
    async nettoyer() {
      if (dossier !== null) await rm(dossier, { recursive: true, force: true });
    },
  };
}

/** Chemin d'un outil PostgreSQL : RUNAX_SAUVEGARDE_PG_BIN (dossier des binaires d'une version), sinon le PATH. */
export function cheminOutil(nom: 'pg_dump' | 'pg_restore', env: Env = process.env): string {
  const dossier = env.RUNAX_SAUVEGARDE_PG_BIN?.trim();
  return dossier ? path.join(dossier, nom) : nom;
}

export interface VersionPostgres {
  texte: string;
  majeure: number;
}

/** Version d'un outil (pg_dump --version), refus s'il est introuvable. */
export async function versionOutil(binaire: string): Promise<VersionPostgres> {
  const { code, sortie } = await executer(binaire, ['--version'], { PATH: process.env.PATH ?? '' });
  const trouve = /\(PostgreSQL\)\s+(\d+)(?:\.\d+)*/.exec(sortie);
  if (code !== 0 || !trouve) {
    throw new ErreurSauvegarde(
      `${path.basename(binaire)} est introuvable ou ne répond pas : installez le client PostgreSQL de la même version majeure que le serveur (ou réglez RUNAX_SAUVEGARDE_PG_BIN).`,
      'outil',
    );
  }
  return { texte: trouve[0].replace(/^\(PostgreSQL\)\s+/, ''), majeure: Number(trouve[1]) };
}

/** Lignes d'erreur d'un outil, sans détail ni valeur, pour un message sûr. */
export function resumerErreurs(sortie: string): string {
  const lignes = sortie
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^(pg_dump|pg_restore)(\.exe)?: (error|erreur|fatal)/i.test(l))
    .map((l) =>
      l
        .replace(/\s+(DETAIL|DÉTAIL|CONTEXT|CONTEXTE|HINT|ASTUCE)\s*:.*$/i, '')
        .replace(/\(([^)]*)\)=\(([^)]*)\)/g, '(…)=(…)')
        .slice(0, 300),
    );
  return lignes.length > 0 ? lignes.slice(0, 3).join(' | ') : 'aucun message d’erreur exploitable';
}

const SORTIE_MAX = 64 * 1024;

/** Lance un outil et attend sa fin ; garde au plus 64 Kio de sa sortie d'erreur. */
export function executer(
  binaire: string,
  args: string[],
  env: Record<string, string>,
): Promise<{ code: number | null; sortie: string }> {
  return new Promise((resoudre) => {
    let sortie = '';
    const processus = spawn(binaire, args, { env: env as NodeJS.ProcessEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    const garder = (morceau: Buffer) => {
      if (sortie.length < SORTIE_MAX) sortie += morceau.toString('utf8');
    };
    processus.stdout.on('data', garder);
    processus.stderr.on('data', garder);
    processus.on('error', () => resoudre({ code: null, sortie }));
    processus.on('close', (code) => resoudre({ code, sortie }));
  });
}
