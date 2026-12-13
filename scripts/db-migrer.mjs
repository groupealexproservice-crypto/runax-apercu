#!/usr/bin/env node
/**
 * Migrations PostgreSQL de RUNAX (A2).
 *
 * Applique les fichiers de db/migrations dans l'ordre, une seule fois chacun, au schéma courant de la connexion :
 * - un verrou consultatif empêche deux exécutions simultanées de s'entremêler ;
 * - chaque migration passe dans sa propre transaction, avec son enregistrement dans schema_migrations : une migration
 *   qui échoue ne laisse rien derrière elle ;
 * - la somme de contrôle (SHA-256) d'une migration déjà appliquée est revérifiée à chaque exécution : un fichier modifié
 *   après coup, ou une migration connue de la base mais absente du dépôt, arrête tout sans rien appliquer.
 *
 * - sauvegarde avant migration (A3) : sur une base qui a déjà reçu des migrations, une sauvegarde chiffrée réussie est
 *   faite juste avant d'appliquer les suivantes. En production (RUNAX_ENVIRONNEMENT=production), elle est obligatoire :
 *   si elle échoue, rien n'est appliqué. Hors production, elle est faite si elle est configurée
 *   (RUNAX_SAUVEGARDE_CLE et RUNAX_SAUVEGARDE_DOSSIER), et --sans-sauvegarde l'écarte. Voir docs/sauvegardes.md.
 *
 * Utilisation (la chaîne de connexion vient de l'environnement ; elle n'est jamais affichée) :
 *   RUNAX_DATABASE_URL=… npm run db:migrer              applique les migrations en attente
 *   RUNAX_DATABASE_URL=… npm run db:migrer -- --verifier  n'applique rien ; code 1 si une migration manque ou a changé
 *
 * Aucune base hébergée n'est configurée par ce dépôt : ce script sert en local et dans l'intégration continue.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

export const DOSSIER_MIGRATIONS = fileURLToPath(new URL('../db/migrations/', import.meta.url));

/** Clé du verrou consultatif propre aux migrations RUNAX (valeur arbitraire, fixe). */
const CLE_VERROU = 726_120_260;
const DELAI_VERROU_MS = 60_000;
const NOM_FICHIER = /^(\d{4})_[a-z0-9_]+\.sql$/;
const CONTROLE_TRANSACTION = /^\s*(BEGIN|COMMIT|ROLLBACK|START\s+TRANSACTION|END)\b/im;

/** Lit et vérifie les migrations du dossier : noms conformes, numéros consécutifs depuis 0001. */
export async function lireMigrations(dossier = DOSSIER_MIGRATIONS) {
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.sql')).sort();
  const migrations = [];
  for (const [rang, fichier] of fichiers.entries()) {
    const correspondance = NOM_FICHIER.exec(fichier);
    if (!correspondance)
      throw new Error(`Nom de migration non conforme : ${fichier} (attendu : 0001_description.sql).`);
    const version = correspondance[1];
    if (Number(version) !== rang + 1) {
      throw new Error(`Numérotation des migrations interrompue à ${fichier} : version ${rang + 1} attendue.`);
    }
    // Fins de ligne normalisées : une extraction Windows (CRLF) ne change pas la somme de contrôle.
    const sql = (await readFile(join(dossier, fichier), 'utf8')).replaceAll('\r\n', '\n');
    if (CONTROLE_TRANSACTION.test(sql)) {
      throw new Error(`La migration ${fichier} gère elle-même une transaction : retirez BEGIN, COMMIT ou ROLLBACK.`);
    }
    migrations.push({ version, nom: fichier, sql, somme: createHash('sha256').update(sql).digest('hex') });
  }
  return migrations;
}

async function verrouiller(client, delaiMs) {
  const limite = Date.now() + delaiMs;
  for (;;) {
    const { rows } = await client.query('SELECT pg_try_advisory_lock($1) AS obtenu', [CLE_VERROU]);
    if (rows[0]?.obtenu === true) return;
    if (Date.now() > limite)
      throw new Error('Une autre exécution des migrations garde le verrou : réessayez plus tard.');
    await attendre(100);
  }
}

async function creerTableDeSuivi(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      nom text NOT NULL,
      somme_controle text NOT NULL,
      appliquee_le timestamptz NOT NULL DEFAULT now()
    )`);
}

/** Compare la base au dépôt. Lève une erreur si une migration appliquée a changé ou n'existe plus dans le dépôt. */
async function etatDe(client, migrations) {
  const { rows } = await client.query('SELECT version, nom, somme_controle FROM schema_migrations ORDER BY version');
  for (const ligne of rows) {
    const migration = migrations.find((m) => m.version === ligne.version);
    if (!migration) {
      throw new Error(`La base contient la migration ${ligne.nom}, absente du dépôt : rien n'a été appliqué.`);
    }
    if (migration.somme !== ligne.somme_controle) {
      throw new Error(`La migration ${migration.nom} a été modifiée après son application : rien n'a été appliqué.`);
    }
  }
  const appliquees = new Set(rows.map((l) => l.version));
  return { appliquees, enAttente: migrations.filter((m) => !appliquees.has(m.version)) };
}

/**
 * Applique les migrations en attente au schéma courant de `client` (un pg.Client ou un client de pg.Pool).
 * Renvoie le schéma visé, les migrations appliquées par cet appel et le nombre de migrations déjà en place.
 */
export async function appliquerMigrations(
  client,
  { dossier = DOSSIER_MIGRATIONS, delaiVerrouMs = DELAI_VERROU_MS } = {},
) {
  const migrations = await lireMigrations(dossier);
  await verrouiller(client, delaiVerrouMs);
  try {
    const schema = (await client.query('SELECT current_schema() AS schema')).rows[0]?.schema ?? null;
    if (schema === null) throw new Error('Aucun schéma courant : vérifiez le search_path de la connexion.');
    await creerTableDeSuivi(client);
    const { appliquees, enAttente } = await etatDe(client, migrations);
    const nouvelles = [];
    for (const migration of enAttente) {
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query('INSERT INTO schema_migrations (version, nom, somme_controle) VALUES ($1, $2, $3)', [
          migration.version,
          migration.nom,
          migration.somme,
        ]);
        await client.query('COMMIT');
      } catch (erreur) {
        await client.query('ROLLBACK');
        throw new Error(`La migration ${migration.nom} a échoué et a été annulée : ${erreur.message}`, {
          cause: erreur,
        });
      }
      nouvelles.push(migration.nom);
    }
    return { schema, appliquees: nouvelles, dejaEnPlace: appliquees.size };
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [CLE_VERROU]);
  }
}

/** Vérifie sans rien appliquer. Renvoie les migrations en attente (vide si la base est à jour). */
export async function verifierMigrations(client, { dossier = DOSSIER_MIGRATIONS } = {}) {
  const migrations = await lireMigrations(dossier);
  const existe = await client.query("SELECT to_regclass('schema_migrations') IS NOT NULL AS existe");
  if (existe.rows[0]?.existe !== true) return migrations.map((m) => m.nom);
  const { enAttente } = await etatDe(client, migrations);
  return enAttente.map((m) => m.nom);
}

/**
 * Exigence de sauvegarde avant d'appliquer des migrations à une base qui en a déjà reçu :
 * - obligatoire : la sauvegarde est faite, et son échec bloque les migrations ;
 * - aucune : les migrations sont appliquées sans sauvegarde (hors production seulement), avec le message donné ;
 * - refus : rien n'est fait.
 */
export function exigenceSauvegarde(env, { sansSauvegarde = false } = {}) {
  const production = (env.RUNAX_ENVIRONNEMENT ?? '').trim().toLowerCase() === 'production';
  if (production) {
    if (sansSauvegarde) {
      return {
        mode: 'refus',
        message: '--sans-sauvegarde est refusé en production : la sauvegarde avant migration est obligatoire.',
      };
    }
    return { mode: 'obligatoire' };
  }
  if (sansSauvegarde) {
    return { mode: 'aucune', message: 'Sauvegarde avant migration écartée (--sans-sauvegarde, hors production).' };
  }
  if (env.RUNAX_SAUVEGARDE_CLE?.trim() && env.RUNAX_SAUVEGARDE_DOSSIER?.trim()) return { mode: 'obligatoire' };
  return {
    mode: 'aucune',
    message: 'Aucune sauvegarde avant migration : elle n’est pas configurée (hors production seulement).',
  };
}

const SCRIPT_SAUVEGARDE = fileURLToPath(new URL('./sauvegarde.ts', import.meta.url));
const CHARGEUR_TS = new URL('./chargeur-ts.mjs', import.meta.url).href;

/** Sauvegarde chiffrée de la base de RUNAX_DATABASE_URL, par la commande habituelle. Vrai si elle a réussi. */
function sauvegarderAvantMigration() {
  const resultat = spawnSync(
    process.execPath,
    ['--import', CHARGEUR_TS, SCRIPT_SAUVEGARDE, 'creer', '--raison', 'avant-migration', '--source', 'postgres'],
    { env: process.env, stdio: 'inherit' },
  );
  return resultat.status === 0;
}

async function nombreAppliquees(client) {
  const existe = await client.query("SELECT to_regclass('schema_migrations') IS NOT NULL AS existe");
  if (existe.rows[0]?.existe !== true) return 0;
  const { rows } = await client.query('SELECT count(*)::int AS n FROM schema_migrations');
  return rows[0]?.n ?? 0;
}

async function principal() {
  const url = process.env.RUNAX_DATABASE_URL?.trim();
  if (!url) {
    console.error('RUNAX_DATABASE_URL est absente : aucune base visée, rien n’a été fait.');
    process.exit(1);
  }
  const verifierSeulement = process.argv.includes('--verifier');
  const client = new pg.Client({
    connectionString: url,
    application_name: 'runax-migrations',
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
    if (verifierSeulement) {
      const enAttente = await verifierMigrations(client);
      if (enAttente.length > 0) {
        console.error(`Migrations en attente : ${enAttente.join(', ')}.`);
        process.exitCode = 1;
      } else {
        console.log('Base à jour : toutes les migrations du dépôt sont appliquées, sans modification.');
      }
      return;
    }
    const enAttente = await verifierMigrations(client);
    if (enAttente.length > 0 && (await nombreAppliquees(client)) > 0) {
      const exigence = exigenceSauvegarde(process.env, { sansSauvegarde: process.argv.includes('--sans-sauvegarde') });
      if (exigence.mode === 'refus') {
        console.error(`Migrations arrêtées : ${exigence.message}`);
        process.exitCode = 1;
        return;
      }
      if (exigence.mode === 'aucune') {
        console.log(exigence.message);
      } else {
        console.log(`Migrations en attente (${enAttente.join(', ')}) : sauvegarde chiffrée avant migration.`);
        if (!sauvegarderAvantMigration()) {
          console.error('Migrations arrêtées : la sauvegarde avant migration a échoué, aucune migration appliquée.');
          process.exitCode = 1;
          return;
        }
      }
    }
    const resultat = await appliquerMigrations(client);
    const detail = resultat.appliquees.length > 0 ? resultat.appliquees.join(', ') : 'aucune (base déjà à jour)';
    console.log(
      `Schéma « ${resultat.schema} » : ${resultat.dejaEnPlace} migration(s) déjà en place ; appliquée(s) : ${detail}.`,
    );
  } catch (erreur) {
    // Le message d'erreur de pg ne contient pas la chaîne de connexion ; elle n'est jamais affichée.
    console.error(`Migrations arrêtées : ${erreur.message}`);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal();
}
