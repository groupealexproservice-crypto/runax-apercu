/**
 * Base modèle des tests PostgreSQL, préparée une seule fois par exécution (globalSetup de vitest.postgres.config.ts).
 *
 * Les vraies migrations du dépôt sont appliquées une fois au modèle. Chaque test reçoit ensuite sa propre copie
 * (tests/postgres/aide.ts) : PostgreSQL recopie la base entière, contraintes, index, séquences et suivi des migrations
 * compris. Rejouer les 30 migrations avant chaque test coûtait presque tout le temps de la série, d'autant que leur
 * verrou, propre à une base, faisait attendre les fichiers lancés en parallèle.
 *
 * Toutes les bases de l'exécution portent le même préfixe, tiré au hasard : la fin de la série supprime celles qu'un
 * test interrompu aurait laissées, et seulement celles-là.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { executer, sansAttendreLeDisque, SCHEMA_DE_TEST, urlDeBase } from './connexion';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Préfixe des bases de cette exécution, ou null sans RUNAX_TEST_DATABASE_URL. */
    prefixeBases: string | null;
  }
}

export default async function preparerModele(projet: TestProject): Promise<(() => Promise<void>) | undefined> {
  const url = process.env.RUNAX_TEST_DATABASE_URL?.trim();
  if (!url) {
    projet.provide('prefixeBases', null);
    return undefined;
  }
  const prefixe = `runax_vitest_${randomBytes(4).toString('hex')}`;
  const remettreLeDisque = await sansAttendreLeDisque(url);

  const nettoyer = async () => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    try {
      const { rows } = await client.query<{ nom: string }>(
        'SELECT datname AS nom FROM pg_database WHERE starts_with(datname, $1)',
        [`${prefixe}_`],
      );
      for (const { nom } of rows) await client.query(`DROP DATABASE IF EXISTS ${nom} WITH (FORCE)`);
    } finally {
      await client.end();
    }
    await remettreLeDisque();
  };

  try {
    for (const modele of ['vide', 'migre']) {
      await executer(url, `CREATE DATABASE ${prefixe}_${modele}`);
      await executer(urlDeBase(url, `${prefixe}_${modele}`), `CREATE SCHEMA ${SCHEMA_DE_TEST}`);
    }
    const client = new pg.Client({
      connectionString: urlDeBase(url, `${prefixe}_migre`),
      options: `-c search_path=${SCHEMA_DE_TEST}`,
    });
    await client.connect();
    try {
      await appliquerMigrations(client);
    } finally {
      await client.end();
    }
  } catch (erreur) {
    await nettoyer();
    throw erreur;
  }
  projet.provide('prefixeBases', prefixe);
  return nettoyer;
}
