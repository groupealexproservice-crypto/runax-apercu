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
 * - copie restaurée en quarantaine : migrée sans nouvelle sauvegarde, puisque la sauvegarde dont elle vient reste la
 *   référence ; elle reste en quarantaine. Une copie incomplète ou altérée est refusée.
 *
 * Utilisation (la chaîne de connexion vient de l'environnement ; elle n'est jamais affichée) :
 *   RUNAX_DATABASE_URL=… npm run db:migrer              applique les migrations en attente
 *   RUNAX_DATABASE_URL=… npm run db:migrer -- --verifier  n'applique rien ; code 1 si une migration manque ou a changé
 *
 * Aucune base hébergée n'est configurée par ce dépôt : ce script sert en local et dans l'intégration continue.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import { appliquerMigrations, verifierMigrations } from './moteur-migrations.mjs';

export { DOSSIER_MIGRATIONS, appliquerMigrations, lireMigrations, verifierMigrations } from './moteur-migrations.mjs';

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

/** Étape de la reprise si la base est une copie restaurée, sinon null : lue par le code du serveur, pas par une seconde règle. */
async function etapeReprise(client) {
  await import('./chargeur-ts.mjs');
  const { etatReprisePostgres } = await import('../lib/serveur/sauvegarde/quarantaine-postgres.ts');
  return (await etatReprisePostgres(client))?.etape ?? null;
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
    const etape = await etapeReprise(client);
    if (etape !== null && etape !== 'integrite') {
      console.error(
        'Migrations arrêtées : cette copie restaurée est incomplète ou altérée. Refaites la restauration dans une base vierge ; aucune migration appliquée.',
      );
      process.exitCode = 1;
      return;
    }
    const enAttente = await verifierMigrations(client);
    if (etape === 'integrite') {
      console.log(
        'Copie restaurée en quarantaine : pas de nouvelle sauvegarde, celle dont elle vient reste la référence. La copie reste fermée après les migrations.',
      );
    } else if (enAttente.length > 0 && (await nombreAppliquees(client)) > 0) {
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
