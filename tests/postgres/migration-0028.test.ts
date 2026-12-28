/**
 * Preuves de la migration 0028 : installation vierge, passage 0027→0028,
 * conservation des historiques, distinction 0 / NULL, contrôle d’intégrité,
 * sauvegarde et restauration.
 */
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterEach, expect, it } from 'vitest';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { identifiantCle, type CleSauvegarde } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { controlerSchemaMigrations, versionsAttendues } from '../../scripts/verifier-schema-migrations.mjs';
import { creerSchemaDeTest, decrireSiPostgres, URL_TEST, type SchemaDeTest } from './aide';

const INSERT_USAGER = `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
  politique_version, consentement_le, pays, age_minimum)
  VALUES ('athlete', 'test-athlete', 'test-athlete', 'athlete@example.test', 'non-utilisé', false, '', $1,
    '2026-12-12', $1, 'CA-QC', 14)`;

function urlDeBase(url: string, nom: string): string {
  const morceaux = /^(postgres(?:ql)?:\/\/[^/]*\/)([^?]*)(.*)$/.exec(url);
  if (!morceaux) throw new Error('Chaîne de connexion non reconnue.');
  return `${morceaux[1]}${nom}${morceaux[3]}`;
}

async function administrer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: URL_TEST ?? undefined });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

decrireSiPostgres('migration 0028 — intégrité et charge nullable', () => {
  const bases: SchemaDeTest[] = [];
  const basesNommees: string[] = [];
  let dossier = '';

  afterEach(async () => {
    while (bases.length > 0) await bases.pop()?.fermer();
    while (basesNommees.length > 0) await administrer(`DROP DATABASE IF EXISTS ${basesNommees.pop()} WITH (FORCE)`);
    if (dossier) await rm(dossier, { recursive: true, force: true });
    dossier = '';
  });

  it('1a installe 0001 à 0037 sur un schéma PostgreSQL vierge', async () => {
    const base = await creerSchemaDeTest({ migrer: false });
    bases.push(base);
    const client = await base.pool.connect();
    try {
      const resultat = await appliquerMigrations(client);
      expect(resultat.appliquees.at(0)).toBe('0001_schema_initial.sql');
      expect(resultat.appliquees.at(-1)).toBe('0037_demandes_stage_suspendues.sql');
      expect(resultat.appliquees).toHaveLength(37);
      const versions = await client.query<{ version: string }>(
        'SELECT version FROM schema_migrations ORDER BY version',
      );
      const controle = controlerSchemaMigrations(
        await versionsAttendues(),
        versions.rows.map((r) => r.version),
      );
      expect(controle.ok).toBe(true);
      const colonne = await client.query(
        `SELECT is_nullable FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = 'syntheses_hebdo' AND column_name = 'charge'`,
        [base.schema],
      );
      expect(colonne.rows).toEqual([{ is_nullable: 'YES' }]);
    } finally {
      client.release();
    }
  });

  it('1b-1c migre 0027 vers 0028 sans altérer les charges historiques 0 et > 0', async () => {
    const base = await creerSchemaDeTest({ migrer: false });
    bases.push(base);
    const client = await base.pool.connect();
    try {
      const dossierEssai = await mkdtemp(path.join(tmpdir(), 'runax-0028-'));
      const { copyFile } = await import('node:fs/promises');
      const { DOSSIER_MIGRATIONS, lireMigrations } = await import('../../scripts/db-migrer.mjs');
      for (const migration of await lireMigrations()) {
        if (migration.nom >= '0028_synthese_charge_nullable.sql') continue;
        await copyFile(path.join(DOSSIER_MIGRATIONS, migration.nom), path.join(dossierEssai, migration.nom));
      }
      await appliquerMigrations(client, { dossier: dossierEssai });
      await client.query(INSERT_USAGER, ['2026-12-12T15:00:00.000Z']);
      await client.query(
        `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le) VALUES
         ('athlete', '2026-12-05', 1, 0, false, $1),
         ('athlete', '2026-12-12', 2, 300, true, $1)`,
        ['2026-12-12T15:00:00.000Z'],
      );
      const avant = await client.query(
        `SELECT usager_id, fin::text AS fin, seances_rpe, charge, suffisant, calcule_le
         FROM syntheses_hebdo ORDER BY fin`,
      );
      await copyFile(
        path.join(DOSSIER_MIGRATIONS, '0028_synthese_charge_nullable.sql'),
        path.join(dossierEssai, '0028_synthese_charge_nullable.sql'),
      );
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({
        appliquees: ['0028_synthese_charge_nullable.sql'],
      });
      const apres = await client.query(
        `SELECT usager_id, fin::text AS fin, seances_rpe, charge, suffisant, calcule_le
         FROM syntheses_hebdo ORDER BY fin`,
      );
      expect(apres.rows).toEqual(avant.rows);
      expect(apres.rows.map((r) => r.charge)).toEqual([0, 300]);
      await rm(dossierEssai, { recursive: true, force: true });
    } finally {
      client.release();
    }
  });

  it('1d lit et écrit 0 et NULL comme deux valeurs distinctes', async () => {
    const base = await creerSchemaDeTest();
    bases.push(base);
    const stockage = creerStockagePostgres(base.pool);
    await base.pool.query(INSERT_USAGER, ['2026-12-12T15:00:00.000Z']);
    await stockage.transaction(async (d) => {
      await d.synthesesHebdo.enregistrer({
        usagerId: 'athlete',
        fin: '2026-12-12',
        seancesRpe: 2,
        charge: 0,
        suffisant: true,
        calculeLe: '2026-12-12T15:00:00.000Z',
      });
      await d.synthesesHebdo.enregistrer({
        usagerId: 'athlete',
        fin: '2026-12-19',
        seancesRpe: 0,
        charge: null,
        suffisant: false,
        calculeLe: '2026-12-19T15:00:00.000Z',
      });
    });
    const zero = await stockage.lire((d) => d.synthesesHebdo.de('athlete', '2026-12-12'));
    const nulle = await stockage.lire((d) => d.synthesesHebdo.de('athlete', '2026-12-19'));
    expect(zero?.charge).toBe(0);
    expect(zero?.charge).not.toBeNull();
    expect(nulle?.charge).toBeNull();
    expect(nulle?.charge).not.toBe(0);
  });

  it('1e refuse un trou 0027 même si MAX reste 0037', async () => {
    const base = await creerSchemaDeTest();
    bases.push(base);
    await base.pool.query(`DELETE FROM schema_migrations WHERE version = '0027'`);
    const versions = await base.pool.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version',
    );
    const appliquees = versions.rows.map((r) => r.version);
    expect(appliquees.at(-1)).toBe('0037');
    const controle = controlerSchemaMigrations(await versionsAttendues(), appliquees);
    expect(controle.ok).toBe(false);
    expect(controle.erreurs.join(' ')).toMatch(/0027/);
  });

  it('1f sauvegarde et restaure charge 0, NULL, > 0 et schema_migrations', async () => {
    const nomSource = `runax_0028_${randomBytes(3).toString('hex')}_test`;
    const nomCible = `runax_0028r_${randomBytes(3).toString('hex')}_test`;
    await administrer(`CREATE DATABASE ${nomSource}`);
    await administrer(`CREATE DATABASE ${nomCible}`);
    basesNommees.push(nomSource, nomCible);
    const urlSource = urlDeBase(URL_TEST ?? '', nomSource);
    const urlCible = urlDeBase(URL_TEST ?? '', nomCible);
    const source = new pg.Client({ connectionString: urlSource });
    await source.connect();
    try {
      await appliquerMigrations(source);
      await source.query(INSERT_USAGER, ['2026-12-12T15:00:00.000Z']);
      await source.query(
        `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le) VALUES
         ('athlete', '2026-12-05', 2, 0, true, $1),
         ('athlete', '2026-12-12', 0, NULL, false, $1),
         ('athlete', '2026-12-19', 2, 300, true, $1)`,
        ['2026-12-12T15:00:00.000Z'],
      );
    } finally {
      await source.end();
    }

    dossier = await mkdtemp(path.join(tmpdir(), 'runax-0028-sauv-'));
    const brute = randomBytes(32);
    const cle: CleSauvegarde = { id: identifiantCle(brute), cle: brute };
    const manifeste = await sauvegarderPostgres({ url: urlSource, dossier, cle, raison: 'manuelle' });
    expect(manifeste.migrations.at(-1)).toBe('0037_demandes_stage_suspendues.sql');
    await restaurerPostgres({
      fichier: cheminSauvegarde(dossier, manifeste.nom),
      url: urlCible,
      baseConfirmee: nomCible,
      cles: [cle],
    });

    const cible = new pg.Client({ connectionString: urlCible });
    await cible.connect();
    try {
      const lignes = await cible.query(`SELECT fin::text AS fin, charge, suffisant FROM syntheses_hebdo ORDER BY fin`);
      expect(lignes.rows).toEqual([
        { fin: '2026-12-05', charge: 0, suffisant: true },
        { fin: '2026-12-12', charge: null, suffisant: false },
        { fin: '2026-12-19', charge: 300, suffisant: true },
      ]);
      const versions = await cible.query<{ version: string }>('SELECT version FROM schema_migrations ORDER BY version');
      expect(
        controlerSchemaMigrations(
          await versionsAttendues(),
          versions.rows.map((r) => r.version),
        ).ok,
      ).toBe(true);
    } finally {
      await cible.end();
    }
  });
});
