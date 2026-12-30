/**
 * Sauvegarde et restauration de la base PostgreSQL (A3).
 *
 * Sauvegarde : une transaction REPEATABLE READ en lecture seule exporte son instantané ; les empreintes des tables
 * sont calculées dans cet instantané, et pg_dump (format custom, compressé) le reprend (--snapshot). Le fichier et
 * le manifeste décrivent donc exactement le même état, même si l'application écrit pendant ce temps. La sortie de
 * pg_dump est chiffrée au fil de l'eau : aucune copie en clair n'est écrite sur disque.
 *
 * Restauration : uniquement dans une base vierge, nommée deux fois (chaîne RUNAX_RESTAURATION_DATABASE_URL et option
 * --base). Le fichier est vérifié (taille et SHA-256 du manifeste), déchiffré dans un dossier temporaire (0700),
 * restauré par pg_restore en une seule transaction (tout ou rien), puis chaque table est comparée au manifeste
 * (nombre de lignes, empreinte) ainsi que les séquences et les migrations.
 *
 * Empreinte d'une table : SHA-256 de la liste triée des SHA-256 de ses lignes (forme texte de PostgreSQL, réglages
 * d'affichage fixés : UTC, ISO, chiffres flottants standards). Elle ne dépend ni de l'ordre physique des lignes, ni de
 * la version du schéma : elle couvre toutes les tables permanentes de tous les schémas non système.
 *
 * Tables non journalisées (UNLOGGED, aujourd'hui le seul compteur de tentatives limitation_tentatives) : leur
 * structure est sauvegardée, pas leur contenu (--no-unlogged-table-data). Ce contenu est jetable par nature
 * (PostgreSQL le vide lui-même après un arrêt brutal) et ne doit pas survivre plus d'une heure : il n'a rien à faire
 * dans une sauvegarde conservée des semaines. Ces tables sont donc aussi hors des empreintes.
 */
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import {
  exigerBaseOuverte,
  exigerVerrouRestauration,
  exigerVerrouSauvegarde,
  marquerReprisePostgres,
} from './quarantaine-postgres';
import { chiffrerVersFichier, dechiffrerVersFichier, type CleSauvegarde } from './chiffrement';
import {
  cheminSauvegarde,
  ecrireManifeste,
  EXTENSION_PARTIEL,
  EXTENSION_SAUVEGARDE,
  manifesteDe,
  nomSauvegarde,
  preparerDossier,
  verifierFichierSauvegarde,
} from './manifeste';
import {
  cheminOutil,
  executer,
  preparerConnexionLibpq,
  resumerErreurs,
  versionOutil,
  type VersionPostgres,
} from './outils-postgres';
import {
  chronometrer,
  ErreurSauvegarde,
  type EmpreinteTable,
  type Env,
  type Manifeste,
  type RaisonSauvegarde,
  type RapportRestauration,
  type SuiviEtapes,
} from './types';

const SCHEMAS_SYSTEME = `n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'`;

function identifiant(nom: string): string {
  return `"${nom.replaceAll('"', '""')}"`;
}

/** Réglages d'affichage fixes : la forme texte des lignes est la même sur la base d'origine et sur la restaurée. */
async function fixerAffichage(client: pg.ClientBase): Promise<void> {
  await client.query(
    "SET LOCAL timezone TO 'UTC'; SET LOCAL datestyle TO 'ISO, YMD'; SET LOCAL intervalstyle TO 'postgres'; SET LOCAL extra_float_digits TO 1; SET LOCAL bytea_output TO 'hex'",
  );
}

export interface EmpreintesBase {
  tables: Record<string, EmpreinteTable>;
  sequences: Record<string, string | null>;
}

/**
 * Empreintes des tables permanentes et des séquences des schémas non système. À appeler dans une transaction.
 * Les tables non journalisées sont exclues : leur contenu n'est pas sauvegardé (voir l'en-tête).
 */
export async function empreintesBase(client: pg.ClientBase): Promise<EmpreintesBase> {
  await fixerAffichage(client);
  const { rows: listeTables } = await client.query<{ schema: string; table: string }>(
    `SELECT n.nspname AS schema, c.relname AS table FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind = 'r' AND c.relpersistence = 'p' AND ${SCHEMAS_SYSTEME}
     ORDER BY n.nspname COLLATE "C", c.relname COLLATE "C"`,
  );
  const tables: Record<string, EmpreinteTable> = {};
  for (const { schema, table } of listeTables) {
    const { rows } = await client.query<{ lignes: string; empreinte: string }>(
      `SELECT count(*)::text AS lignes,
              encode(sha256(convert_to(coalesce(string_agg(h, '' ORDER BY h COLLATE "C"), ''), 'UTF8')), 'hex') AS empreinte
       FROM (SELECT encode(sha256(convert_to(t::text, 'UTF8')), 'hex') AS h FROM ${identifiant(schema)}.${identifiant(table)} t) x`,
    );
    tables[`${schema}.${table}`] = { lignes: Number(rows[0]?.lignes ?? 0), empreinte: rows[0]?.empreinte ?? '' };
  }
  const { rows: listeSequences } = await client.query<{ nom: string; valeur: string | null }>(
    `SELECT schemaname || '.' || sequencename AS nom, last_value::text AS valeur FROM pg_sequences
     WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY (schemaname || '.' || sequencename) COLLATE "C"`,
  );
  const sequences = Object.fromEntries(listeSequences.map((s) => [s.nom, s.valeur]));
  return { tables, sequences };
}

/** Migrations appliquées (vide si la table de suivi n'existe pas). */
async function migrationsAppliquees(client: pg.ClientBase): Promise<string[]> {
  const existe = await client.query<{ existe: boolean }>(
    "SELECT to_regclass('schema_migrations') IS NOT NULL AS existe",
  );
  if (existe.rows[0]?.existe !== true) return [];
  const { rows } = await client.query<{ nom: string }>('SELECT nom FROM schema_migrations ORDER BY version');
  return rows.map((r) => r.nom);
}

async function versionServeur(client: pg.ClientBase): Promise<VersionPostgres> {
  const { rows } = await client.query<{ num: string; texte: string }>(
    "SELECT current_setting('server_version_num') AS num, current_setting('server_version') AS texte",
  );
  const num = Number(rows[0]?.num ?? 0);
  return { texte: (rows[0]?.texte ?? '').split(' ')[0] ?? '', majeure: Math.floor(num / 10_000) };
}

export async function connecter(url: string, nomApplication: string): Promise<pg.Client> {
  const client = new pg.Client({
    connectionString: url,
    application_name: nomApplication,
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
  } catch (erreur) {
    const code = (erreur as { code?: unknown }).code;
    throw new ErreurSauvegarde(
      `Connexion à PostgreSQL impossible${typeof code === 'string' ? ` (${code})` : ''} : vérifiez la chaîne de connexion et le réseau.`,
      'source',
    );
  }
  return client;
}

export interface OptionsSauvegardePostgres {
  url: string;
  dossier: string;
  cle: CleSauvegarde;
  raison: RaisonSauvegarde;
  maintenant?: () => Date;
  env?: Env;
  suivi?: SuiviEtapes;
}

/** Sauvegarde chiffrée de la base désignée par `url`. Renvoie le manifeste écrit. */
export async function sauvegarderPostgres(options: OptionsSauvegardePostgres): Promise<Manifeste> {
  const maintenant = options.maintenant ?? (() => new Date());
  const debut = performance.now();
  const creeLe = maintenant();
  const nom = nomSauvegarde('postgres', creeLe);
  await preparerDossier(options.dossier);
  const final = cheminSauvegarde(options.dossier, nom);
  const partiel = `${final}${EXTENSION_PARTIEL}`;
  const outil = await versionOutil(cheminOutil('pg_dump', options.env));
  const client = await connecter(options.url, 'runax-sauvegarde');
  let connexion: Awaited<ReturnType<typeof preparerConnexionLibpq>> | null = null;
  // Vrai entre le renommage du fichier chiffré et l'écriture de son manifeste.
  let fichierSansManifeste = false;
  try {
    // Ne pas transformer une cible non réconciliée en une nouvelle sauvegarde ordinaire.
    await exigerVerrouSauvegarde(client);
    await exigerBaseOuverte(client);
    const { rows } = await client.query<{ base: string; encodage: string }>(
      "SELECT current_database() AS base, current_setting('server_encoding') AS encodage",
    );
    const base = rows[0]?.base ?? '';
    if (rows[0]?.encodage !== 'UTF8') {
      throw new ErreurSauvegarde(`La base est encodée en ${rows[0]?.encodage ?? '?'}, pas en UTF8.`, 'source');
    }
    const serveur = await versionServeur(client);
    if (outil.majeure !== serveur.majeure) {
      throw new ErreurSauvegarde(
        `pg_dump ${outil.texte} et le serveur ${serveur.texte} n'ont pas la même version majeure : installez le client PostgreSQL ${serveur.majeure} (ou réglez RUNAX_SAUVEGARDE_PG_BIN).`,
        'version',
      );
    }
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const instantane = (await client.query<{ s: string }>('SELECT pg_export_snapshot() AS s')).rows[0]?.s ?? '';
    const { tables, sequences } = await chronometrer(options.suivi, 'empreintes de la base', () =>
      empreintesBase(client),
    );
    const migrations = await migrationsAppliquees(client);
    connexion = await preparerConnexionLibpq(options.url, 'runax-sauvegarde', options.env);
    const env = connexion.env;
    const chiffre = await chronometrer(options.suivi, 'pg_dump et chiffrement', async () => {
      const processus = spawn(
        cheminOutil('pg_dump', options.env),
        ['--format=custom', `--snapshot=${instantane}`, '--no-unlogged-table-data', '--no-password'],
        { env: env as NodeJS.ProcessEnv, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      let erreurs = '';
      processus.stderr.on('data', (morceau: Buffer) => {
        if (erreurs.length < 64 * 1024) erreurs += morceau.toString('utf8');
      });
      const fin = new Promise<number | null>((resoudre) => {
        processus.on('error', () => resoudre(null));
        processus.on('close', (code) => resoudre(code));
      });
      let resultat;
      try {
        resultat = await chiffrerVersFichier(processus.stdout, partiel, options.cle);
      } catch (erreur) {
        processus.kill();
        await fin;
        throw erreur;
      }
      const code = await fin;
      if (code !== 0) {
        await rm(partiel, { force: true });
        throw new ErreurSauvegarde(`pg_dump a échoué (code ${code ?? '?'}) : ${resumerErreurs(erreurs)}.`, 'outil');
      }
      return resultat;
    });
    await client.query('COMMIT');
    await rename(partiel, final);
    fichierSansManifeste = true;
    const manifeste: Manifeste = {
      format: 'runax-sauvegarde',
      version: 1,
      nom,
      source: 'postgres',
      raison: options.raison,
      creeLe: creeLe.toISOString(),
      dureeMs: Math.round(performance.now() - debut),
      fichier: { nom: `${nom}${EXTENSION_SAUVEGARDE}`, taille: chiffre.taille, sha256: chiffre.sha256 },
      chiffrement: { algorithme: 'AES-256-GCM', cle: options.cle.id },
      base,
      versions: {
        serveur: serveur.texte,
        serveurMajeure: serveur.majeure,
        outil: outil.texte,
        outilMajeure: outil.majeure,
      },
      migrations,
      tables,
      sequences,
    };
    await ecrireManifeste(options.dossier, manifeste);
    fichierSansManifeste = false;
    return manifeste;
  } catch (erreur) {
    await client.query('ROLLBACK').catch(() => {});
    await rm(partiel, { force: true });
    // Un fichier chiffré sans manifeste n'est pas une sauvegarde : il est retiré.
    if (fichierSansManifeste) await rm(final, { force: true });
    throw erreur;
  } finally {
    await connexion?.nettoyer();
    await client.end().catch(() => {});
  }
}

/** Valeur entière d'une séquence telle que notée (texte), ou null si elle est absente ou mal formée. */
function entierSequence(valeur: string | null | undefined): bigint | null {
  return typeof valeur === 'string' && /^-?\d+$/.test(valeur) ? BigInt(valeur) : null;
}

/**
 * Écarts entre les empreintes attendues et lues : tables, lignes, séquences.
 * PostgreSQL ne fige pas les séquences dans un instantané : la valeur notée au début de la sauvegarde est une borne
 * inférieure de celle que pg_dump enregistre un instant plus tard. Une séquence restaurée doit donc valoir au moins la
 * valeur notée ; elle la dépasse si des lignes ont été écrites pendant la sauvegarde, et ne doit jamais être en retard.
 */
export function ecartsEmpreintes(attendu: EmpreintesBase, lu: EmpreintesBase): string[] {
  const ecarts: string[] = [];
  const noms = new Set([...Object.keys(attendu.tables), ...Object.keys(lu.tables)]);
  for (const nom of [...noms].sort()) {
    const a = attendu.tables[nom];
    const b = lu.tables[nom];
    if (!a) ecarts.push(`table en trop : ${nom}`);
    else if (!b) ecarts.push(`table absente : ${nom}`);
    else if (a.lignes !== b.lignes) ecarts.push(`${nom} : ${b.lignes} ligne(s) au lieu de ${a.lignes}`);
    else if (a.empreinte !== b.empreinte) ecarts.push(`${nom} : contenu différent`);
  }
  const sequences = new Set([...Object.keys(attendu.sequences), ...Object.keys(lu.sequences)]);
  for (const nom of [...sequences].sort()) {
    if (!Object.hasOwn(attendu.sequences, nom)) ecarts.push(`séquence en trop : ${nom}`);
    else if (!Object.hasOwn(lu.sequences, nom)) ecarts.push(`séquence absente : ${nom}`);
    else {
      const a = attendu.sequences[nom] ?? null;
      const b = lu.sequences[nom] ?? null;
      if (a === null) continue; // jamais utilisée au début de la sauvegarde : toute valeur restaurée convient
      const minimum = entierSequence(a);
      const restauree = entierSequence(b);
      if (minimum === null || restauree === null || restauree < minimum) {
        ecarts.push(`séquence ${nom} en retard (${b ?? 'jamais utilisée'} au lieu d'au moins ${a})`);
      }
    }
  }
  return ecarts;
}

/** Nombre d'objets (tables, vues, séquences…) hors schémas système : 0 pour une base vierge. */
async function objetsExistants(client: pg.ClientBase): Promise<number> {
  const { rows } = await client.query<{ nombre: string }>(
    `SELECT count(*)::text AS nombre FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f') AND ${SCHEMAS_SYSTEME}`,
  );
  return Number(rows[0]?.nombre ?? 0);
}

export interface OptionsRestaurationPostgres {
  fichier: string;
  url: string;
  baseConfirmee: string;
  cles: readonly CleSauvegarde[];
  env?: Env;
  suivi?: SuiviEtapes;
}

/** Restaure une sauvegarde PostgreSQL dans une base vierge, puis la vérifie table par table. */
/**
 * Rien dans une sauvegarde ne dit si un partage a été retiré depuis : aucun ne revient ouvert, l'athlète le choisira de
 * nouveau. Fait après la vérification et avant la marque « integrite » ; une sauvegarde d'avant 0029 n'a pas la première
 * table, une sauvegarde d'avant 0040 n'a pas la seconde (rapports du laboratoire).
 */
async function fermerPartages(client: pg.Client): Promise<number> {
  let fermes = 0;
  for (const table of ['partages_suivi', 'lab_rapports_partages']) {
    const { rows } = await client.query<{ present: boolean }>('SELECT to_regclass($1) IS NOT NULL AS present', [table]);
    if (!rows[0]?.present) continue;
    const { rowCount } = await client.query(
      `UPDATE ${table} SET retire_le = greatest(now(), accorde_le) WHERE retire_le IS NULL`,
    );
    fermes += rowCount ?? 0;
  }
  return fermes;
}

export async function restaurerPostgres(options: OptionsRestaurationPostgres): Promise<RapportRestauration> {
  const manifeste = await manifesteDe(options.fichier);
  if (manifeste.source !== 'postgres' || manifeste.versions === null) {
    throw new ErreurSauvegarde("Cette sauvegarde n'est pas celle d'une base PostgreSQL.", 'format');
  }
  const versions = manifeste.versions;
  await chronometrer(options.suivi, 'vérification du fichier', () =>
    verifierFichierSauvegarde(options.fichier, manifeste),
  );
  if (!options.cles.some((c) => c.id === manifeste.chiffrement.cle)) {
    throw new ErreurSauvegarde(
      `Aucune clé configurée ne correspond à cette sauvegarde (clé ${manifeste.chiffrement.cle.slice(0, 8)}…) : ajoutez l'ancienne clé dans RUNAX_SAUVEGARDE_CLES_PRECEDENTES.`,
      'cle',
    );
  }
  const outil = await versionOutil(cheminOutil('pg_restore', options.env));
  if (outil.majeure < versions.outilMajeure) {
    throw new ErreurSauvegarde(
      `pg_restore ${outil.texte} est plus ancien que le pg_dump ${versions.outil} de la sauvegarde.`,
      'version',
    );
  }
  const client = await connecter(options.url, 'runax-restauration');
  let temporaire: string | null = null;
  let connexion: Awaited<ReturnType<typeof preparerConnexionLibpq>> | null = null;
  try {
    const base = (await client.query<{ base: string }>('SELECT current_database() AS base')).rows[0]?.base ?? '';
    if (base !== options.baseConfirmee) {
      throw new ErreurSauvegarde(
        `La connexion désigne la base « ${base} », pas « ${options.baseConfirmee} » : rien n'a été fait.`,
        'cible',
      );
    }
    const serveur = await versionServeur(client);
    if (serveur.majeure < versions.serveurMajeure) {
      throw new ErreurSauvegarde(
        `Le serveur cible (${serveur.texte}) est plus ancien que celui de la sauvegarde (${versions.serveur}).`,
        'version',
      );
    }
    // Exclusivité avant contrôle du vide : aucune transaction applicative, sauvegarde ou restauration concurrente.
    // Le verrou de session tient jusqu’au finally client.end(), sans dépendre de la connexion pg_restore.
    await exigerVerrouRestauration(client);
    const objets = await objetsExistants(client);
    if (objets > 0) {
      throw new ErreurSauvegarde(
        `La base « ${base} » n'est pas vide (${objets} objet(s)) : la restauration ne se fait que dans une base vierge. Rien n'a été fait.`,
        'cible',
      );
    }
    temporaire = await mkdtemp(path.join(tmpdir(), 'runax-restauration-'));
    const archive = path.join(temporaire, 'archive.dump');
    await chronometrer(options.suivi, 'déchiffrement', () =>
      dechiffrerVersFichier(options.fichier, options.cles, archive),
    );
    // Avant toute écriture pg_restore : la base reste inaccessible à l'application même si le processus s'interrompt.
    await marquerReprisePostgres(client, base, 'restauration', manifeste.fichier.sha256);
    connexion = await preparerConnexionLibpq(options.url, 'runax-restauration', options.env);
    const env = connexion.env;
    await chronometrer(options.suivi, 'pg_restore', async () => {
      const { code, sortie } = await executer(
        cheminOutil('pg_restore', options.env),
        [
          '--no-owner',
          '--no-privileges',
          '--exit-on-error',
          '--single-transaction',
          '--no-password',
          `--dbname=${base}`,
          archive,
        ],
        env,
      );
      if (code !== 0) {
        throw new ErreurSauvegarde(
          `pg_restore a échoué (code ${code ?? '?'}) : ${resumerErreurs(sortie)}. Transaction annulée : la base reste vierge.`,
          'outil',
        );
      }
    });
    const lues = await chronometrer(options.suivi, 'vérification de la base restaurée', async () => {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      try {
        const empreintes = await empreintesBase(client);
        const migrations = await migrationsAppliquees(client);
        await client.query('COMMIT');
        return { ...empreintes, migrations };
      } catch (erreur) {
        await client.query('ROLLBACK').catch(() => {});
        throw erreur;
      }
    });
    const ecarts = ecartsEmpreintes(manifeste, lues);
    if (lues.migrations.join(',') !== manifeste.migrations.join(',')) ecarts.push('migrations différentes');
    if (ecarts.length > 0) {
      throw new ErreurSauvegarde(
        `La base restaurée diffère de la sauvegarde : ${ecarts.slice(0, 10).join(' ; ')}. Elle est laissée en place pour examen.`,
        'verification',
      );
    }
    const partagesFermes = await fermerPartages(client);
    // L'intégrité de l'instantané S ne prouve pas la réconciliation des retraits postérieurs. On reste fermé.
    await marquerReprisePostgres(client, base, 'integrite', manifeste.fichier.sha256);
    const tables = Object.values(lues.tables);
    return {
      manifeste,
      tables: tables.length,
      lignes: tables.reduce((somme, t) => somme + t.lignes, 0),
      partagesFermes,
    };
  } finally {
    if (temporaire !== null) await rm(temporaire, { recursive: true, force: true });
    await connexion?.nettoyer();
    await client.end().catch(() => {});
  }
}
