import { afterEach, expect, it } from 'vitest';
import type pg from 'pg';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

/** Tout ce qui définit le schéma : colonnes, contraintes, index, séquences, déclencheurs, fonctions et migrations. */
async function definition(pool: pg.Pool): Promise<Record<string, string[]>> {
  const requetes = {
    colonnes: `SELECT concat_ws('|', c.relname, c.relkind, c.relpersistence, a.attnum, a.attname,
                 format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated,
                 pg_get_expr(d.adbin, d.adrelid)) AS ligne
               FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
               LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
               WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind <> 'i'`,
    contraintes: `SELECT concat_ws('|', conrelid::regclass, conname, convalidated, pg_get_constraintdef(oid)) AS ligne
                  FROM pg_constraint WHERE connamespace = current_schema()::regnamespace`,
    index: `SELECT indexdef AS ligne FROM pg_indexes WHERE schemaname = current_schema()`,
    sequences: `SELECT concat_ws('|', sequencename, data_type, start_value, increment_by, last_value) AS ligne
                FROM pg_sequences WHERE schemaname = current_schema()`,
    declencheurs: `SELECT pg_get_triggerdef(t.oid) AS ligne FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                   WHERE c.relnamespace = current_schema()::regnamespace AND NOT t.tgisinternal`,
    fonctions: `SELECT pg_get_functiondef(oid) AS ligne FROM pg_proc
                WHERE pronamespace = current_schema()::regnamespace`,
    migrations: `SELECT concat_ws('|', version, nom, somme_controle) AS ligne FROM schema_migrations`,
  };
  const resultat: Record<string, string[]> = {};
  for (const [nom, sql] of Object.entries(requetes)) {
    const { rows } = await pool.query<{ ligne: string }>(sql);
    resultat[nom] = rows.map((r) => r.ligne).sort();
  }
  return resultat;
}

decrireSiPostgres('bases jetables des tests PostgreSQL', () => {
  const bases: SchemaDeTest[] = [];
  const nouvelle = async (options?: { migrer?: boolean }) => {
    const base = await creerSchemaDeTest(options);
    bases.push(base);
    return base;
  };
  afterEach(async () => {
    while (bases.length > 0) await bases.pop()?.fermer();
  });

  it('la copie du modèle a exactement le schéma que donnent les migrations rejouées sur une base vide', async () => {
    const [copie, rejouee] = [await nouvelle(), await nouvelle({ migrer: false })];
    const client = await rejouee.pool.connect();
    try {
      await appliquerMigrations(client);
    } finally {
      client.release();
    }
    const attendue = await definition(rejouee.pool);
    expect(attendue.colonnes?.length).toBeGreaterThan(100);
    expect(attendue.contraintes?.length).toBeGreaterThan(50);
    expect(attendue.migrations?.length).toBeGreaterThanOrEqual(30);
    expect(await definition(copie.pool)).toEqual(attendue);
  });

  it('ce qu’un test écrit, supprime ou verrouille ne se voit ni dans une autre base ni dans la suivante', async () => {
    const [une, autre] = [await nouvelle(), await nouvelle()];
    const nombre = async (base: SchemaDeTest) =>
      (await base.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM limitation_tentatives')).rows[0]?.n;
    const migrations = async (base: SchemaDeTest) =>
      (await base.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM schema_migrations')).rows[0]?.n;
    const avant = await migrations(autre);

    await une.pool.query("INSERT INTO limitation_tentatives (cle, horodatage) VALUES (repeat('a', 64), now())");
    await une.pool.query('DELETE FROM schema_migrations');
    expect([await nombre(une), await migrations(une)]).toEqual([1, 0]);

    const suivante = await nouvelle();
    for (const base of [autre, suivante]) expect([await nombre(base), await migrations(base)]).toEqual([0, avant]);

    // Un verrou consultatif est propre à une base : deux tests ne s'attendent plus.
    const [tenant, voisin] = [await une.pool.connect(), await autre.pool.connect()];
    try {
      await tenant.query('SELECT pg_advisory_lock(42)');
      const { rows } = await voisin.query<{ obtenu: boolean }>('SELECT pg_try_advisory_lock(42) AS obtenu');
      expect(rows[0]?.obtenu).toBe(true);
    } finally {
      tenant.release(true);
      voisin.release(true);
    }
  });
});
