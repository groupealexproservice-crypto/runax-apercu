import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  appliquerMigrations,
  DOSSIER_MIGRATIONS,
  lireMigrations,
  verifierMigrations,
} from '../../scripts/db-migrer.mjs';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

const TABLES = [
  'affectations',
  'blocages',
  'bravos',
  'coachs',
  'commentaires',
  'evenements_audit',
  'plans_enregistres',
  'programmes',
  'schema_migrations',
  'sessions',
  'signalements',
  'sorties',
  'usagers',
];

let dossierEssai = '';

/** Copie les migrations du dépôt dans un dossier d'essai, où un test peut en ajouter ou en modifier. */
async function dossierAvecMigrationsDuDepot(): Promise<string> {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-migrations-'));
  for (const migration of await lireMigrations()) {
    await copyFile(path.join(DOSSIER_MIGRATIONS, migration.nom), path.join(dossier, migration.nom));
  }
  return dossier;
}

beforeEach(async () => {
  dossierEssai = await dossierAvecMigrationsDuDepot();
});

afterEach(async () => {
  await rm(dossierEssai, { recursive: true, force: true });
});

it('lit les migrations du dépôt dans l’ordre, avec leur somme de contrôle', async () => {
  const migrations = await lireMigrations();
  expect(migrations.map((m) => m.nom)).toEqual(['0001_schema_initial.sql']);
  expect(migrations[0]?.somme).toMatch(/^[0-9a-f]{64}$/);
});

it('refuse un nom non conforme, une numérotation interrompue ou une transaction écrite dans la migration', async () => {
  await writeFile(path.join(dossierEssai, '0003_saut.sql'), 'SELECT 1;');
  await expect(lireMigrations(dossierEssai)).rejects.toThrow('Numérotation des migrations interrompue');
  await rm(path.join(dossierEssai, '0003_saut.sql'));

  await writeFile(path.join(dossierEssai, '0002 Majuscules.sql'), 'SELECT 1;');
  await expect(lireMigrations(dossierEssai)).rejects.toThrow('Nom de migration non conforme');
  await rm(path.join(dossierEssai, '0002 Majuscules.sql'));

  await writeFile(path.join(dossierEssai, '0002_transaction.sql'), 'BEGIN;\nSELECT 1;\nCOMMIT;\n');
  await expect(lireMigrations(dossierEssai)).rejects.toThrow('gère elle-même une transaction');
});

it('une fin de ligne Windows ne change pas la somme de contrôle', async () => {
  const [origine] = await lireMigrations();
  if (!origine) throw new Error('migration attendue');
  await writeFile(path.join(dossierEssai, origine.nom), origine.sql.replaceAll('\n', '\r\n'));
  const [copie] = await lireMigrations(dossierEssai);
  expect(copie?.somme).toBe(origine.somme);
});

decrireSiPostgres('migrations sur PostgreSQL', () => {
  let base: SchemaDeTest;

  beforeEach(async () => {
    base = await creerSchemaDeTest({ migrer: false });
  });

  afterEach(async () => {
    await base.fermer();
  });

  it('applique le schéma sur une base vide, puis ne fait rien à la seconde exécution', async () => {
    const client = await base.pool.connect();
    try {
      expect(await verifierMigrations(client)).toEqual(['0001_schema_initial.sql']);
      expect(await appliquerMigrations(client)).toEqual({
        schema: base.schema,
        appliquees: ['0001_schema_initial.sql'],
        dejaEnPlace: 0,
      });
      expect(await appliquerMigrations(client)).toEqual({ schema: base.schema, appliquees: [], dejaEnPlace: 1 });
      expect(await verifierMigrations(client)).toEqual([]);
      const tables = await client.query<{ table_name: string }>(
        'SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name',
        [base.schema],
      );
      expect(tables.rows.map((r) => r.table_name)).toEqual(TABLES);
    } finally {
      client.release();
    }
  });

  it('deux exécutions simultanées appliquent le schéma une seule fois', async () => {
    const [premier, second] = await Promise.all([base.pool.connect(), base.pool.connect()]);
    try {
      const resultats = await Promise.all([appliquerMigrations(premier), appliquerMigrations(second)]);
      expect(resultats.map((r) => r.appliquees.length).sort()).toEqual([0, 1]);
      const suivi = await premier.query('SELECT version FROM schema_migrations');
      expect(suivi.rows).toEqual([{ version: '0001' }]);
    } finally {
      premier.release();
      second.release();
    }
  });

  it('refuse une migration modifiée après son application, sans rien appliquer de plus', async () => {
    const client = await base.pool.connect();
    try {
      await appliquerMigrations(client, { dossier: dossierEssai });
      await writeFile(path.join(dossierEssai, '0001_schema_initial.sql'), '-- modifiée\nSELECT 1;\n');
      await writeFile(path.join(dossierEssai, '0002_suite.sql'), 'CREATE TABLE suite (id integer);\n');
      await expect(appliquerMigrations(client, { dossier: dossierEssai })).rejects.toThrow(
        'La migration 0001_schema_initial.sql a été modifiée après son application',
      );
      await expect(verifierMigrations(client, { dossier: dossierEssai })).rejects.toThrow('a été modifiée');
      const suite = await client.query("SELECT to_regclass('suite') AS table");
      expect(suite.rows[0]?.table).toBeNull();
    } finally {
      client.release();
    }
  });

  it('refuse une base qui contient une migration absente du dépôt', async () => {
    const client = await base.pool.connect();
    try {
      await writeFile(path.join(dossierEssai, '0002_suite.sql'), 'CREATE TABLE suite (id integer);\n');
      await appliquerMigrations(client, { dossier: dossierEssai });
      await expect(appliquerMigrations(client)).rejects.toThrow(
        'La base contient la migration 0002_suite.sql, absente du dépôt',
      );
    } finally {
      client.release();
    }
  });

  it('une migration qui échoue est annulée entièrement, et les précédentes restent', async () => {
    const client = await base.pool.connect();
    try {
      await writeFile(
        path.join(dossierEssai, '0002_echec.sql'),
        'CREATE TABLE a_moitie (id integer);\nSELECT 1 / 0;\n',
      );
      await expect(appliquerMigrations(client, { dossier: dossierEssai })).rejects.toThrow(
        'La migration 0002_echec.sql a échoué et a été annulée',
      );
      const moitie = await client.query("SELECT to_regclass('a_moitie') AS table");
      expect(moitie.rows[0]?.table).toBeNull();
      const suivi = await client.query('SELECT version FROM schema_migrations ORDER BY version');
      expect(suivi.rows).toEqual([{ version: '0001' }]);
      // Le verrou a été rendu : une nouvelle exécution sans la migration fautive passe.
      await rm(path.join(dossierEssai, '0002_echec.sql'));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [] });
    } finally {
      client.release();
    }
  });
});
