import { afterAll, beforeAll, expect, it } from 'vitest';
import { colonneDe, NOMS_DECRITS, TABLES_DECRITES, type DescriptionTable } from '@/lib/serveur/depots/decrites';
import { suiteTablesDecrites } from '../partages/tables-decrites';
import { creerSchemaDeTest, decrireSiPostgres, stockagePostgresDeTest, type SchemaDeTest } from './aide';

decrireSiPostgres('PostgreSQL', () => suiteTablesDecrites(stockagePostgresDeTest));

decrireSiPostgres('tables décrites et schéma de la base', () => {
  let base: SchemaDeTest;
  beforeAll(async () => {
    base = await creerSchemaDeTest();
  });
  afterAll(() => base.fermer());

  it('chaque description a exactement les colonnes de sa table, et les mêmes colonnes facultatives', async () => {
    for (const nom of NOMS_DECRITS) {
      const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Record<string, unknown>>;
      const { rows } = await base.pool.query<{ column_name: string; is_nullable: string }>(
        `SELECT column_name, is_nullable FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = $2 AND column_name <> 'ordre' ORDER BY column_name`,
        [base.schema, description.table],
      );
      const attendues = Object.entries(description.champs)
        .map(([champ, nature]) => ({
          column_name: colonneDe(champ),
          is_nullable: 'nul' in nature && nature.nul === true ? 'YES' : 'NO',
        }))
        .sort((a, b) => a.column_name.localeCompare(b.column_name));
      expect(
        rows.sort((a, b) => a.column_name.localeCompare(b.column_name)),
        nom,
      ).toEqual(attendues);
    }
  });

  it('chaque référence décrite est une clé étrangère, avec la même suite à une suppression', async () => {
    const { rows } = await base.pool.query<{ table: string; colonne: string; cible: string; suite: string }>(
      `SELECT c.conrelid::regclass::text AS "table", a.attname AS colonne, c.confrelid::regclass::text AS cible,
              c.confdeltype AS suite
       FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
       WHERE c.contype = 'f' AND c.connamespace = $1::regnamespace`,
      [base.schema],
    );
    const nomSimple = (nom: string) => nom.split('.').at(-1);
    const tables: Record<string, string> = {
      usagers: 'usagers',
      sorties: 'sorties',
      plans: 'plans_enregistres',
      clubs: 'clubs',
      evenementsSportifs: 'evenements_sportifs',
      ...Object.fromEntries(NOMS_DECRITS.map((nom) => [nom, TABLES_DECRITES[nom].table])),
    };
    for (const nom of NOMS_DECRITS) {
      const description = TABLES_DECRITES[nom] as unknown as DescriptionTable<Record<string, unknown>>;
      const enBase = rows
        .filter((r) => nomSimple(r.table) === description.table)
        .map((r) => ({ colonne: r.colonne, cible: nomSimple(r.cible), suite: r.suite }))
        .sort((a, b) => a.colonne.localeCompare(b.colonne));
      const decrites = Object.entries(description.references ?? {})
        .flatMap(([champ, reference]) =>
          reference
            ? [
                {
                  colonne: colonneDe(champ),
                  cible: tables[reference.vers],
                  suite: reference.siSupprime === 'nul' ? 'n' : 'c',
                },
              ]
            : [],
        )
        .sort((a, b) => a.colonne.localeCompare(b.colonne));
      expect(enBase, nom).toEqual(decrites);
    }
  });
});
