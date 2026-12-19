/**
 * Outils des tests PostgreSQL : une base locale ou le service de l'intégration continue, jamais une base hébergée.
 *
 * Chaque appel à creerSchemaDeTest crée un schéma vide au nom unique, et un pool dont toutes les connexions
 * l'utilisent : les fichiers de test peuvent tourner en parallèle sans se gêner. Le schéma est supprimé à la fin.
 *
 * Sans RUNAX_TEST_DATABASE_URL, les tests PostgreSQL sont sautés en local. Dans l'intégration continue,
 * RUNAX_EXIGER_POSTGRES=1 transforme cette absence en échec : un test sauté ne peut pas passer pour un test réussi.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { describe } from 'vitest';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import type { StockageDeTest } from '../partages/stockages';

export const URL_TEST = process.env.RUNAX_TEST_DATABASE_URL?.trim() || null;

if (URL_TEST === null && process.env.RUNAX_EXIGER_POSTGRES === '1') {
  throw new Error(
    'RUNAX_TEST_DATABASE_URL est absente alors que RUNAX_EXIGER_POSTGRES=1 : aucun test PostgreSQL ne tourne.',
  );
}

export const decrireSiPostgres = URL_TEST === null ? describe.skip : describe;

export interface SchemaDeTest {
  schema: string;
  pool: pg.Pool;
  fermer(): Promise<void>;
}

async function executerEnAdministration(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: URL_TEST ?? undefined });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** Crée un schéma vide et unique ; par défaut, les migrations du dépôt y sont appliquées. */
export async function creerSchemaDeTest(options: { migrer?: boolean } = {}): Promise<SchemaDeTest> {
  if (URL_TEST === null) throw new Error('RUNAX_TEST_DATABASE_URL est absente.');
  const schema = `test_${randomBytes(6).toString('hex')}`;
  await executerEnAdministration(`CREATE SCHEMA ${schema}`);
  const pool = new pg.Pool({ connectionString: URL_TEST, options: `-c search_path=${schema}`, max: 6 });
  if (options.migrer !== false) {
    const client = await pool.connect();
    try {
      await appliquerMigrations(client);
    } finally {
      client.release();
    }
  }
  return {
    schema,
    pool,
    async fermer() {
      await pool.end();
      await executerEnAdministration(`DROP SCHEMA ${schema} CASCADE`);
    },
  };
}

/** Stockage PostgreSQL de l'application sur un schéma de test migré, pour les suites partagées (tests/partages). */
export async function stockagePostgresDeTest(): Promise<StockageDeTest> {
  const base = await creerSchemaDeTest();
  return { stockage: creerStockagePostgres(base.pool), fermer: () => base.fermer() };
}
