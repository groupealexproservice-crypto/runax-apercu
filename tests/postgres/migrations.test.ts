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
  'academie_essais',
  'affectations',
  'ajustements_allure',
  'alertes_suivi',
  'avantages',
  'avis',
  'avis_incidents',
  'bilans_recuperation',
  'blocages',
  'bravos',
  'campagne_admissibilites',
  'campagne_compteurs',
  'campagne_contributions',
  'campagne_inscriptions',
  'campagne_periodes',
  'campagne_regles',
  'campagnes',
  'challenge_participants',
  'challenges',
  'chaussures',
  'club_exclusions',
  'club_invitations',
  'club_membres',
  'club_publications',
  'clubs',
  'coach_echanges',
  'coachs',
  'codes_remis',
  'commentaires',
  'concours',
  'concours_validations',
  'connexions',
  'consentements',
  'courriels',
  'decisions_moderation',
  'demandes_partenariat',
  'evenement_participants',
  'evenements_audit',
  'evenements_paiement',
  'evenements_sportifs',
  'factures_abonnement',
  'gagnants',
  'jetons',
  'lab_avis',
  'lab_comparaisons',
  'lab_conditions',
  'lab_courses',
  'lab_mesures',
  'lab_prevus',
  'lab_profils',
  'lab_rapports',
  'lab_rapports_partages',
  'lab_selection',
  'lab_tests',
  'limitation_tentatives',
  'lots',
  'marque_acces',
  'marques',
  'messages_coach',
  'objectifs_course',
  'organisation_gestes',
  'organisation_invitations',
  'organisation_membres',
  'organisations',
  'partages_suivi',
  'partenariats',
  'plans_enregistres',
  'preferences_avis',
  'preferences_rappels',
  'profils_coureur',
  'programmes',
  'rappels_envoyes',
  'receptions',
  'references_allure',
  'relances_paiement',
  'remboursements_abonnement',
  'repetitions_course',
  'revocations',
  'schema_migrations',
  'sessions',
  'signalements',
  'sorties',
  'sorties_chaussures',
  'sorties_ecartees',
  'stage_interets',
  'stage_jours',
  'stages',
  'strategies_course',
  'syntheses_hebdo',
  'tirages',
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
  '0019_protection_donnees.sql',
  '0020_suite_protection_donnees.sql',
  '0021_challenges_collectifs.sql',
  '0022_connecteurs.sql',
  '0023_clubs.sql',
  '0024_partenaires.sql',
  '0025_avis_challenges.sql',
  '0026_performance_lab.sql',
  '0027_coach_intelligence.sql',
  '0028_synthese_charge_nullable.sql',
  '0029_identites_suivi_accord.sql',
  '0030_equipement.sql',
  '0031_stages.sql',
  '0032_objectifs_course.sql',
  '0033_academie_quiz.sql',
  '0034_organisations.sql',
  '0035_laboratoire.sql',
  '0036_journal_revocations.sql',
  '0037_demandes_stage_suspendues.sql',
  '0038_commentaires_suspendus.sql',
  '0039_renouvellement_accord.sql',
  '0040_laboratoire_rapports.sql',
  '0041_allures_expliquees.sql',
  '0042_repetitions_course.sql',
  '0043_commerce_abonnements.sql',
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

/** Laisse dans le dossier d'essai les seules migrations d'avant celle-ci : la base d'avant, sans trou de numérotation. */
async function garderAvant(migration: string): Promise<void> {
  const suivantes = MIGRATIONS_DU_DEPOT.filter((nom) => nom >= migration);
  await Promise.all(suivantes.map((nom) => rm(path.join(dossierEssai, nom))));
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

  it('la migration 0028 rend la charge nullable sans réécrire les zéros historiques', async () => {
    const client = await base.pool.connect();
    try {
      await garderAvant('0028_synthese_charge_nullable.sql');
      await appliquerMigrations(client, { dossier: dossierEssai });
      await client.query(
        `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
           politique_version, consentement_le, pays, age_minimum)
         VALUES ('athlete', 'test-athlete', 'test-athlete', 'athlete@example.test', 'non-utilisé', false, '', $1,
           '2026-12-12', $1, 'CA-QC', 14)`,
        ['2026-12-12T15:00:00.000Z'],
      );
      await client.query(
        `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le)
         VALUES ('athlete', '2026-12-12', 1, 0, false, $1)`,
        ['2026-12-12T15:00:00.000Z'],
      );
      await copyFile(
        path.join(DOSSIER_MIGRATIONS, '0028_synthese_charge_nullable.sql'),
        path.join(dossierEssai, '0028_synthese_charge_nullable.sql'),
      );
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({
        appliquees: ['0028_synthese_charge_nullable.sql'],
      });
      const historique = await client.query(
        `SELECT charge, suffisant FROM syntheses_hebdo WHERE usager_id = 'athlete'`,
      );
      expect(historique.rows).toEqual([{ charge: 0, suffisant: false }]);
      await client.query(
        `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le)
         VALUES ('athlete', '2026-12-19', 0, NULL, false, $1)`,
        ['2026-12-19T15:00:00.000Z'],
      );
      const nulle = await client.query(`SELECT charge FROM syntheses_hebdo WHERE fin = '2026-12-19'`);
      expect(nulle.rows).toEqual([{ charge: null }]);
      await expect(
        client.query(
          `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le)
           VALUES ('athlete', '2026-12-26', 0, -1, false, $1)`,
          ['2026-12-26T15:00:00.000Z'],
        ),
      ).rejects.toThrow();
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

  it('la migration 0018 donne la langue française aux accords existants, puis exige la langue de chaque accord', async () => {
    const client = await base.pool.connect();
    try {
      // La base d'avant : les migrations jusqu'à la 0017, avec un accord donné et un accord retiré.
      const migration = '0018_langue_consentements.sql';
      await garderAvant(migration);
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

  it('la migration 0019 réunit les signalements et marque les anciens messages automatiques', async () => {
    const client = await base.pool.connect();
    try {
      // La base d'avant : les migrations jusqu'à la 0018, avec un club, un signalement social ouvert, un fermé sur un
      // événement disparu, et une alerte validée avec son message automatique.
      const migration = '0019_protection_donnees.sql';
      await garderAvant(migration);
      await appliquerMigrations(client, { dossier: dossierEssai });
      const cree = '2026-12-12T15:00:00.000Z';
      for (const id of ['athlete', 'coach']) {
        await client.query(
          `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
             politique_version, consentement_le, pays, age_minimum)
           VALUES ($1, $2, $2, $3, 'non-utilisé', false, '', $4, '2026-12-12', $4, 'CA-QC', 14)`,
          [id, `test-${id}`, `${id}@example.test`, cree],
        );
      }
      await client.query(
        `INSERT INTO clubs (id, nom, description, createur_id, cree_le) VALUES ('club-1', 'Club test', '', 'coach', $1)`,
        [cree],
      );
      await client.query(
        `INSERT INTO signalements_social (id, signale_par_id, cible_type, cible_id, motif, precision, cree_le, statut)
         VALUES ('g1', 'athlete', 'club', 'club-1', 'spam', 'Publicité', $1, 'ouvert'),
                ('g2', 'athlete', 'evenement', 'evenement-disparu', 'spam', '', $1, 'classe')`,
        [cree],
      );
      const detail = 'Charge en hausse de 40 %.';
      const valide = '2026-12-13T10:00:00.000Z';
      await client.query(
        `INSERT INTO alertes_suivi (id, athlete_id, code, statut, fenetre_fin, detail, detectee_le, decidee_le)
         VALUES ('a1', 'athlete', 'charge-hausse', 'validee', '2026-12-13', $1, $2, $2)`,
        [detail, valide],
      );
      await client.query(
        `INSERT INTO messages_coach (id, athlete_id, coach_id, auteur_id, texte, cree_le)
         VALUES ('m1', 'athlete', 'coach', 'coach', $1, $2),
                ('m2', 'athlete', 'coach', 'coach', 'Bravo pour la semaine.', $2),
                ('m3', 'athlete', 'coach', 'athlete', $1, $2)`,
        [`${detail} Le coach confirme l’alerte. Le programme n’est pas modifié.`, valide],
      );
      await copyFile(path.join(DOSSIER_MIGRATIONS, migration), path.join(dossierEssai, migration));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [migration] });
      const signalements = await client.query(
        `SELECT id, cible_type, cible_id, sortie_id, statut, cible_supprimee, ferme_le IS NOT NULL AS ferme
         FROM signalements ORDER BY id`,
      );
      expect(signalements.rows).toEqual([
        {
          id: 'g1',
          cible_type: 'club',
          cible_id: 'club-1',
          sortie_id: null,
          statut: 'ouvert',
          cible_supprimee: false,
          ferme: false,
        },
        {
          id: 'g2',
          cible_type: 'evenement',
          cible_id: 'evenement-disparu',
          sortie_id: null,
          statut: 'classe',
          cible_supprimee: true,
          ferme: true,
        },
      ]);
      const table = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'signalements_social'`,
        [base.schema],
      );
      expect(table.rows).toEqual([]);
      const messages = await client.query('SELECT id, alerte_code FROM messages_coach ORDER BY id');
      expect(messages.rows).toEqual([
        { id: 'm1', alerte_code: 'charge-hausse' },
        { id: 'm2', alerte_code: null },
        { id: 'm3', alerte_code: null },
      ]);
      // Un club peut maintenant porter une décision, sans sortie.
      await client.query(
        `INSERT INTO decisions_moderation (id, signalement_id, cible_type, cible_id, sortie_id, auteur_id, regle,
           explication, decide_le, etat, contestation, contestation_texte, reponse, pseudo_remplace, ancien_pseudo,
           pseudo_attribue, presentation_retiree, ancienne_presentation)
         VALUES ('d1', 'g1', 'club', 'club-1', NULL, 'coach', 'spam', 'Publicité répétée.', $1, 'en-vigueur',
           'aucune', '', '', false, '', '', false, '')`,
        [valide],
      );
      await client.query(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, langue)
         VALUES ('k1', 'athlete', 'recuperation', '2026-12-23', $1, 'fr')`,
        [valide],
      );
    } finally {
      client.release();
    }
  });

  it('la migration 0025 garde les avis des clubs, n’active pas le rappel et refuse un avis sans sujet', async () => {
    const client = await base.pool.connect();
    try {
      const migration = '0025_avis_challenges.sql';
      await garderAvant(migration);
      await appliquerMigrations(client, { dossier: dossierEssai });
      const cree = '2026-12-12T15:00:00.000Z';
      await client.query(
        `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
           politique_version, consentement_le, pays, age_minimum)
         VALUES ('ana', 'test-ana', 'test-ana', 'ana@example.test', 'non-utilisé', false, '', $1, '2026-12-12', $1,
           'CA-QC', 14)`,
        [cree],
      );
      await client.query(
        `INSERT INTO clubs (id, nom, description, createur_id, cree_le, slug, acces, publication, fuseau)
         VALUES ('club', 'Club test', '', 'ana', $1, 'club-test', 'public', 'equipe', 'America/Montreal')`,
        [cree],
      );
      await client.query(
        `INSERT INTO avis (id, usager_id, type, club_id, cle, cree_le) VALUES ('a1', 'ana', 'publication', 'club', 'publication:club', $1)`,
        [cree],
      );
      await client.query(
        `INSERT INTO preferences_avis (usager_id, nouvelles_sorties, changements, rappels, publications, courriel, modifie_le)
         VALUES ('ana', false, true, true, true, true, $1)`,
        [cree],
      );
      await copyFile(path.join(DOSSIER_MIGRATIONS, migration), path.join(dossierEssai, migration));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [migration] });

      const avis = await client.query('SELECT id, club_id, campagne_id, periode_id FROM avis');
      expect(avis.rows).toEqual([{ id: 'a1', club_id: 'club', campagne_id: null, periode_id: null }]);
      const choix = await client.query(
        'SELECT nouvelles_sorties, courriel, challenges, rappels_challenge FROM preferences_avis',
      );
      expect(choix.rows).toEqual([
        { nouvelles_sorties: false, courriel: true, challenges: true, rappels_challenge: false },
      ]);
      await expect(
        client.query(
          `INSERT INTO avis (id, usager_id, type, cle, cree_le) VALUES ('a2', 'ana', 'publication', 'x', $1)`,
          [cree],
        ),
      ).rejects.toMatchObject({ constraint: 'avis_sujet_check' });
      // Les valeurs de départ n'ont servi qu'aux lignes existantes : le serveur écrit toujours les deux choix.
      const defauts = await client.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = 'preferences_avis' AND column_default IS NOT NULL`,
        [base.schema],
      );
      expect(defauts.rows).toEqual([]);
    } finally {
      client.release();
    }
  });

  it('la migration 0020 efface les données de santé gardées sans accord et les inscriptions restées après un départ', async () => {
    const client = await base.pool.connect();
    try {
      const migration = '0020_suite_protection_donnees.sql';
      await garderAvant(migration);
      await appliquerMigrations(client, { dossier: dossierEssai });
      const cree = '2026-12-12T15:00:00.000Z';
      const retire = '2026-12-14T15:00:00.000Z';
      for (const id of ['avec', 'sans', 'retire', 'coach']) {
        await client.query(
          `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
             politique_version, consentement_le, pays, age_minimum)
           VALUES ($1, $2, $2, $3, 'non-utilisé', false, '', $4, '2026-12-12', $4, 'CA-QC', 14)`,
          [id, `test-${id}`, `${id}@example.test`, cree],
        );
      }
      // Un accord d'un autre type ne couvre rien ici ; un accord retiré non plus.
      await client.query(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, retire_le, langue)
         VALUES ('k1', 'avec', 'recuperation', '2026-12-23', $1, NULL, 'fr'),
                ('k2', 'sans', 'sante', '2026-12-22', $1, NULL, 'fr'),
                ('k3', 'retire', 'recuperation', '2026-12-23', $1, $2, 'fr')`,
        [cree, retire],
      );
      for (const id of ['avec', 'sans', 'retire']) {
        await client.query(
          `INSERT INTO bilans_recuperation (athlete_id, date_bilan, fatigue, saisi_le) VALUES ($1, '2026-12-12', 3, $2)`,
          [id, cree],
        );
        for (const code of ['mots-cles', 'fatigue-elevee', 'charge-hausse']) {
          await client.query(
            `INSERT INTO alertes_suivi (id, athlete_id, code, statut, fenetre_fin, detail, detectee_le)
             VALUES ($1, $2, $3, 'detectee', '2026-12-12', 'Alerte de test.', $4)`,
            [`${id}-${code}`, id, code, cree],
          );
          await client.query(
            `INSERT INTO messages_coach (id, athlete_id, coach_id, auteur_id, texte, cree_le, alerte_code)
             VALUES ($1, $2, 'coach', 'coach', 'Message automatique de test.', $4, $3)`,
            [`${id}-${code}`, id, code, cree],
          );
        }
        await client.query(
          `INSERT INTO messages_coach (id, athlete_id, coach_id, auteur_id, texte, cree_le)
           VALUES ($1, $2, 'coach', $2, 'Message écrit.', $3)`,
          [`${id}-ecrit`, id, cree],
        );
      }
      // « sans » a quitté le club avant la correction : son inscription au challenge réservé est restée.
      await client.query(
        `INSERT INTO clubs (id, nom, description, createur_id, cree_le) VALUES ('club', 'Club test', '', 'coach', $1)`,
        [cree],
      );
      await client.query(
        `INSERT INTO club_membres (club_id, usager_id, role, rejoint_le)
         VALUES ('club', 'coach', 'admin', $1), ('club', 'avec', 'membre', $1)`,
        [cree],
      );
      await client.query(
        `INSERT INTO challenges (id, club_id, titre, description, debut, fin, createur_id, cree_le)
         VALUES ('reserve', 'club', 'Challenge du club', '', '2026-12-01', '2026-12-31', 'coach', $1),
                ('libre', NULL, 'Challenge libre', '', '2026-12-01', '2026-12-31', 'coach', $1)`,
        [cree],
      );
      await client.query(
        `INSERT INTO challenge_participants (challenge_id, usager_id, rejoint_le)
         VALUES ('reserve', 'avec', $1), ('reserve', 'sans', $1), ('libre', 'sans', $1)`,
        [cree],
      );

      await copyFile(path.join(DOSSIER_MIGRATIONS, migration), path.join(dossierEssai, migration));
      expect(await appliquerMigrations(client, { dossier: dossierEssai })).toMatchObject({ appliquees: [migration] });

      const ids = async (requete: string) => (await client.query<{ id: string }>(requete)).rows.map((r) => r.id);
      expect(await ids('SELECT athlete_id AS id FROM bilans_recuperation')).toEqual(['avec']);
      expect(await ids('SELECT id FROM alertes_suivi ORDER BY id')).toEqual([
        'avec-charge-hausse',
        'avec-fatigue-elevee',
        'avec-mots-cles',
        'retire-charge-hausse',
        'sans-charge-hausse',
      ]);
      expect(await ids('SELECT id FROM messages_coach ORDER BY id')).toEqual([
        'avec-charge-hausse',
        'avec-ecrit',
        'avec-fatigue-elevee',
        'avec-mots-cles',
        'retire-charge-hausse',
        'retire-ecrit',
        'sans-charge-hausse',
        'sans-ecrit',
      ]);
      expect(
        await ids(
          `SELECT challenge_id || ' ' || usager_id AS id FROM challenge_participants ORDER BY challenge_id, usager_id`,
        ),
      ).toEqual(['libre sans', 'reserve avec']);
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
