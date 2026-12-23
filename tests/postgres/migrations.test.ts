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
  'abonnements',
  'affectations',
  'alertes_suivi',
  'avis_incidents',
  'bilans_recuperation',
  'blocages',
  'bravos',
  'challenge_participants',
  'challenges',
  'club_membres',
  'clubs',
  'coachs',
  'commentaires',
  'consentements',
  'courriels',
  'decisions_moderation',
  'evenement_participants',
  'evenements_audit',
  'evenements_paiement',
  'evenements_sportifs',
  'jetons',
  'limitation_tentatives',
  'messages_coach',
  'plans_enregistres',
  'preferences_rappels',
  'profils_coureur',
  'programmes',
  'rappels_envoyes',
  'schema_migrations',
  'sessions',
  'signalements',
  'signalements_social',
  'sorties',
  'syntheses_hebdo',
  'usagers',
];

const MIGRATIONS_DU_DEPOT = [
  '0001_schema_initial.sql',
  '0002_comptes_autonomes.sql',
  '0003_conformite.sql',
  '0004_moderation.sql',
  '0005_changement_adresse.sql',
  '0006_avis_incident.sql',
  '0007_moderation_profils.sql',
  '0008_limitation_tentatives.sql',
  '0009_second_facteur.sql',
  '0010_coeur_v1.sql',
  '0011_abonnement_evenement.sql',
  '0012_modules_academie.sql',
  '0013_pilotage.sql',
  '0014_traces_bilans.sql',
  '0015_import_tours.sql',
  '0016_prenom_passages.sql',
  '0017_social.sql',
  '0018_langue_consentements.sql',
];
const VERSIONS_DU_DEPOT = MIGRATIONS_DU_DEPOT.map((nom) => ({ version: nom.slice(0, 4) }));
/** Numéros libres après les migrations du dépôt : les essais ajoutent leurs fichiers à la suite. */
const SUIVANTE = String(MIGRATIONS_DU_DEPOT.length + 1).padStart(4, '0');
const APRES_LA_SUIVANTE = String(MIGRATIONS_DU_DEPOT.length + 2).padStart(4, '0');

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
  expect(migrations.map((m) => m.nom)).toEqual(MIGRATIONS_DU_DEPOT);
  expect(migrations[0]?.somme).toMatch(/^[0-9a-f]{64}$/);
});

it('refuse un nom non conforme, une numérotation interrompue ou une transaction écrite dans la migration', async () => {
  await writeFile(path.join(dossierEssai, `${APRES_LA_SUIVANTE}_saut.sql`), 'SELECT 1;');
  await expect(lireMigrations(dossierEssai)).rejects.toThrow('Numérotation des migrations interrompue');
  await rm(path.join(dossierEssai, `${APRES_LA_SUIVANTE}_saut.sql`));

  await writeFile(path.join(dossierEssai, `${SUIVANTE} Majuscules.sql`), 'SELECT 1;');
  await expect(lireMigrations(dossierEssai)).rejects.toThrow('Nom de migration non conforme');
  await rm(path.join(dossierEssai, `${SUIVANTE} Majuscules.sql`));

  await writeFile(path.join(dossierEssai, `${SUIVANTE}_transaction.sql`), 'BEGIN;\nSELECT 1;\nCOMMIT;\n');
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
      expect(await verifierMigrations(client)).toEqual(MIGRATIONS_DU_DEPOT);
      expect(await appliquerMigrations(client)).toEqual({
        schema: base.schema,
        appliquees: MIGRATIONS_DU_DEPOT,
        dejaEnPlace: 0,
      });
      expect(await appliquerMigrations(client)).toEqual({
        schema: base.schema,
        appliquees: [],
        dejaEnPlace: MIGRATIONS_DU_DEPOT.length,
      });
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

  it('la migration 0018 donne la langue française aux accords existants, puis exige la langue de chaque accord', async () => {
    const client = await base.pool.connect();
    try {
      // La base d'avant : les migrations jusqu'à la 0017, avec un accord donné et un accord retiré.
      const migration = '0018_langue_consentements.sql';
      await rm(path.join(dossierEssai, migration));
      await appliquerMigrations(client, { dossier: dossierEssai });
      await client.query(
        `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
           politique_version, consentement_le, pays, age_minimum)
         VALUES ('athlete', 'test-athlete', 'test-athlete', 'athlete@example.test', 'non-utilisé', false, '', $1,
           '2026-12-12', $1, 'CA-QC', 14)`,
        ['2026-12-12T15:00:00.000Z'],
      );
      await client.query(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, retire_le)
         VALUES ('k1', 'athlete', 'sante', '2026-12-13', $1, $2),
                ('k2', 'athlete', 'sante', '2026-12-13', $2, NULL),
                ('k3', 'athlete', 'avertissement-coaching', '2026-12-13', $1, NULL)`,
        ['2026-12-13T10:00:00.000Z', '2026-12-14T10:00:00.000Z'],
      );
      await copyFile(path.join(DOSSIER_MIGRATIONS, migration), path.join(dossierEssai, migration));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [migration] });
      const lignes = await client.query('SELECT id, langue, retire_le IS NULL AS actif FROM consentements ORDER BY id');
      expect(lignes.rows).toEqual([
        { id: 'k1', langue: 'fr', actif: false },
        { id: 'k2', langue: 'fr', actif: true },
        { id: 'k3', langue: 'fr', actif: true },
      ]);
      // La valeur par défaut n'a servi qu'aux lignes existantes : un nouvel accord doit dire sa langue.
      const defaut = await client.query(
        `SELECT column_default, is_nullable FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = 'consentements' AND column_name = 'langue'`,
        [base.schema],
      );
      expect(defaut.rows).toEqual([{ column_default: null, is_nullable: 'NO' }]);
    } finally {
      client.release();
    }
  });

  it('deux exécutions simultanées appliquent le schéma une seule fois', async () => {
    const [premier, second] = await Promise.all([base.pool.connect(), base.pool.connect()]);
    try {
      const resultats = await Promise.all([appliquerMigrations(premier), appliquerMigrations(second)]);
      expect(resultats.map((r) => r.appliquees.length).sort()).toEqual([0, MIGRATIONS_DU_DEPOT.length]);
      const suivi = await premier.query('SELECT version FROM schema_migrations ORDER BY version');
      expect(suivi.rows).toEqual(VERSIONS_DU_DEPOT);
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
      await writeFile(path.join(dossierEssai, `${SUIVANTE}_suite.sql`), 'CREATE TABLE suite (id integer);\n');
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
      await writeFile(path.join(dossierEssai, `${SUIVANTE}_suite.sql`), 'CREATE TABLE suite (id integer);\n');
      await appliquerMigrations(client, { dossier: dossierEssai });
      await expect(appliquerMigrations(client)).rejects.toThrow(
        `La base contient la migration ${SUIVANTE}_suite.sql, absente du dépôt`,
      );
    } finally {
      client.release();
    }
  });

  it('une migration qui échoue est annulée entièrement, et les précédentes restent', async () => {
    const client = await base.pool.connect();
    try {
      await writeFile(
        path.join(dossierEssai, `${SUIVANTE}_echec.sql`),
        'CREATE TABLE a_moitie (id integer);\nSELECT 1 / 0;\n',
      );
      await expect(appliquerMigrations(client, { dossier: dossierEssai })).rejects.toThrow(
        `La migration ${SUIVANTE}_echec.sql a échoué et a été annulée`,
      );
      const moitie = await client.query("SELECT to_regclass('a_moitie') AS table");
      expect(moitie.rows[0]?.table).toBeNull();
      const suivi = await client.query('SELECT version FROM schema_migrations ORDER BY version');
      expect(suivi.rows).toEqual(VERSIONS_DU_DEPOT);
      // Le verrou a été rendu : une nouvelle exécution sans la migration fautive passe.
      await rm(path.join(dossierEssai, `${SUIVANTE}_echec.sql`));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [] });
    } finally {
      client.release();
    }
  });
});
