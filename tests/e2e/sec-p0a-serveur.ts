/**
 * Banc des parcours HTTP de SEC-P0-A : une base jetable (fichier JSON ou base PostgreSQL créée pour l'essai) et un serveur
 * construit à part de celui du harnais, sur localhost seulement.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import pg from 'pg';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import type { Stockage } from '../../lib/serveur/depots/types';
import { migrerVersPostgres } from '../../lib/serveur/migration/transfert';
import type { Donnees } from '../../lib/serveur/modele';
import { creerMagasin, NOM_FICHIER } from '../../lib/serveur/stockage';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';

/** Aucune modification du JSON partagé des parcours. Sur PG, jamais de base autre que locale et jetable. `donnees` : le jeu de départ. */
export async function basePourHttp(
  dossier: string,
  donnees?: Donnees,
): Promise<{
  stockage: Stockage;
  env: Record<string, string>;
  fermer: () => Promise<void>;
}> {
  if (process.env.RUNAX_STOCKAGE?.trim() !== 'postgres') {
    if (donnees) await writeFile(join(dossier, NOM_FICHIER), JSON.stringify(donnees), { mode: 0o600 });
    const stockage = creerStockageJson(creerMagasin(dossier));
    return { stockage, env: { RUNAX_STOCKAGE: 'json' }, fermer: () => stockage.fermer() };
  }
  const url = process.env.RUNAX_DATABASE_URL?.trim() ?? '';
  const admin = new pg.Client({ connectionString: url });
  if (!url || !['localhost', '127.0.0.1', '::1'].includes(admin.host) || !/_(test|e2e)$/.test(admin.database ?? '')) {
    throw new Error('Le banc HTTP exige une adresse PostgreSQL locale de test.');
  }
  const nom = `runax_http_${randomBytes(6).toString('hex')}_test`;
  const cible = new URL(url);
  cible.pathname = `/${nom}`;
  let cree = false;
  const supprimer = async () => {
    if (cree) await admin.query(`DROP DATABASE ${nom} WITH (FORCE)`);
  };
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${nom}`);
    cree = true;
    const migration = new pg.Client({ connectionString: cible.toString() });
    if (migration.database !== nom || !['localhost', '127.0.0.1', '::1'].includes(migration.host)) {
      throw new Error('La base HTTP n’est pas celle créée pour cet essai.');
    }
    await migration.connect();
    try {
      await appliquerMigrations(migration);
    } finally {
      await migration.end();
    }
    const pool = creerPoolPostgres(cible.toString());
    const stockage = creerStockagePostgres(pool);
    if (donnees) await migrerVersPostgres(donnees, pool, { baseConfirmee: nom });
    return {
      stockage,
      env: { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: cible.toString() },
      fermer: async () => {
        try {
          await stockage.fermer();
          await supprimer();
        } finally {
          await admin.end();
        }
      },
    };
  } catch (erreur) {
    try {
      await supprimer();
    } finally {
      await admin.end();
    }
    throw erreur;
  }
}

async function portLibre(): Promise<number> {
  const sonde = createServer();
  await new Promise<void>((rendre, refuser) => {
    sonde.once('error', refuser);
    sonde.listen(0, 'localhost', rendre);
  });
  const adresse = sonde.address();
  if (adresse === null || typeof adresse === 'string') throw new Error('Port de test indisponible.');
  await new Promise<void>((rendre, refuser) => sonde.close((e) => (e ? refuser(e) : rendre())));
  return adresse.port;
}

async function arreter(processus: ChildProcess): Promise<void> {
  if (!processus.pid || processus.exitCode !== null || processus.signalCode !== null) return;
  const sorti = new Promise<void>((rendre) => processus.once('exit', () => rendre()));
  processus.kill('SIGTERM');
  await Promise.race([sorti, attendre(4000)]);
  if (processus.exitCode === null && processus.signalCode === null) {
    processus.kill('SIGKILL');
    await sorti;
  }
}

export async function demarrer(dossier: string, env: Record<string, string>) {
  const port = await portLibre();
  // Même origine que les réécritures Next.js (sinon le proxy est traversé une deuxième fois en français).
  // localhost reste strictement local, comme le harnais FR/EN officiel.
  const baseURL = `http://localhost:${port}`;
  const processus = spawn(
    process.execPath,
    [resolve('node_modules/next/dist/bin/next'), 'start', '-H', 'localhost', '-p', String(port)],
    {
      // Pas de configuration réelle héritée : courriels console, aucune tâche automatique, aucun paiement.
      env: {
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? '',
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        RUNAX_ENVIRONNEMENT: 'essai',
        RUNAX_LANGUES: 'fr,en',
        RUNAX_DATA_DIR: dossier,
        RUNAX_TACHES_INTERVALLE_S: '0',
        RUNAX_COURRIEL_MODE: 'console',
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let sorties = '';
  let erreurLancement: Error | undefined;
  processus.once('error', (erreur) => {
    erreurLancement = erreur;
  });
  processus.stdout?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  processus.stderr?.on('data', (texte: Buffer) => (sorties = (sorties + texte.toString()).slice(-8000)));
  try {
    for (let i = 0; i < 120; i++) {
      if (erreurLancement) throw erreurLancement;
      if (processus.exitCode !== null || processus.signalCode !== null) break;
      try {
        const r = await fetch(`${baseURL}/mon-espace/export`, { redirect: 'manual', signal: AbortSignal.timeout(500) });
        const statut = r.status;
        await r.arrayBuffer();
        if (statut === 401) return { baseURL, fermer: () => arreter(processus) };
      } catch {
        // Serveur en démarrage.
      }
      await attendre(250);
    }
    throw new Error(`Serveur HTTP fictif indisponible : ${sorties}`);
  } catch (erreur) {
    await arreter(processus);
    throw erreur;
  }
}
