/** Migration 0029 sur une base 0028 qui contient déjà des données : rattachement, aucune perte, nouvel index. */
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { appliquerMigrations, DOSSIER_MIGRATIONS, lireMigrations } from '../../scripts/db-migrer.mjs';
import { ACCORDS, ACTUEL, ANCIEN, ATHLETE, INSTANTS, SUIVIS } from '../partages/rattachement';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

const FICHIER = '0029_identites_suivi_accord.sql';

decrireSiPostgres('migration 0029 — suivi et accord par identifiant', () => {
  let base: SchemaDeTest;
  let dossier = '';
  afterEach(async () => {
    await base.fermer();
    if (dossier) await rm(dossier, { recursive: true, force: true });
  });

  it('rattache les lignes existantes comme la lecture d’un fichier JSON, sans en perdre ni en redater une', async () => {
    base = await creerSchemaDeTest({ migrer: false });
    dossier = await mkdtemp(path.join(tmpdir(), 'runax-0029-'));
    for (const { nom } of await lireMigrations()) {
      if (nom < FICHIER) await copyFile(path.join(DOSSIER_MIGRATIONS, nom), path.join(dossier, nom));
    }
    const client = await base.pool.connect();
    try {
      await appliquerMigrations(client, { dossier });
      const sql = (texte: string, valeurs: unknown[] = []) => client.query(texte, valeurs);
      for (const id of [ATHLETE, ANCIEN, ACTUEL]) {
        await sql(
          `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
             politique_version, consentement_le, pays, age_minimum)
           VALUES ($1, 'test-' || $1, 'test-' || $1, $1 || '@example.test', 'non-utilisé', false, '', now(),
             '2026-12-12', now(), 'CA-QC', 14)`,
          [id],
        );
      }
      for (const s of SUIVIS) {
        await sql(
          `INSERT INTO affectations (id, coach_id, athlete_id, statut, proposee_le, proposee_par_id, repondue_le, terminee_le)
           VALUES ($1, $2, $3, $4, $5, $2, $6, $7)`,
          [s.id, s.coachId, ATHLETE, s.statut, s.proposeeLe, s.repondueLe, s.termineeLe],
        );
      }
      for (const c of ACCORDS) {
        await sql(
          `INSERT INTO consentements (id, usager_id, type_consentement, version, langue, accorde_le, retire_le)
           VALUES ($1, $2, $3, 'v', 'fr', $4, $5)`,
          [c.id, ATHLETE, c.type, c.accordeLe, c.retireLe],
        );
      }
      for (const [rang, [id, quand]] of INSTANTS.entries()) {
        await sql(
          `INSERT INTO plans_enregistres (id, usager_id, cree_le, titre, plan) VALUES ($1, $2, $3, 'Plan fictif', '{}')`,
          [id, ATHLETE, quand],
        );
        await sql(
          `INSERT INTO programmes (id, coach_id, athlete_id, titre, contenu, statut, cree_le, modifie_le)
           VALUES ($1, $2, $3, 'Programme fictif', 'Texte fictif de test.', 'brouillon', $4, $4)`,
          [id, ACTUEL, ATHLETE, quand],
        );
        await sql(
          `INSERT INTO lab_tests (id, usager_id, protocole, contexte, date, distance_m, duree_s, valide_humain, saisi_le)
           VALUES ($1, $2, '10km', '', '2026-12-01', 10000, 3000, false, $3)`,
          [id, ATHLETE, quand],
        );
        await sql(
          `INSERT INTO bilans_recuperation (athlete_id, date_bilan, fatigue, sommeil_min, qualite_sommeil, note, saisi_le)
           VALUES ($1, DATE '2026-12-01' + $2::int, 3, 420, 3, '', $3)`,
          [ATHLETE, rang, quand],
        );
        for (const code of ['mots-cles', 'charge-hausse']) {
          await sql(
            `INSERT INTO alertes_suivi (id, athlete_id, code, statut, fenetre_fin, detail, detectee_le)
             VALUES ($1, $2, $3, 'ignoree', '2026-12-20', 'Détail fictif.', $4)`,
            [`${code}-${id}`, ATHLETE, code, quand],
          );
        }
      }
      const compter = async () =>
        Promise.all(
          ['plans_enregistres', 'programmes', 'lab_tests', 'bilans_recuperation', 'alertes_suivi'].map(
            async (t) => (await base.pool.query<{ n: string }>(`SELECT count(*) AS n FROM ${t}`)).rows[0]?.n,
          ),
        );
      const avant = await compter();

      await copyFile(path.join(DOSSIER_MIGRATIONS, FICHIER), path.join(dossier, FICHIER));
      expect(await appliquerMigrations(client, { dossier })).toMatchObject({ appliquees: [FICHIER] });
      expect(await compter()).toEqual(avant);

      const colonne = async (texte: string) => (await sql(texte)).rows.map((ligne: { v: string | null }) => ligne.v);
      const suivis = INSTANTS.map(([, , suivi]) => suivi);
      const accords = INSTANTS.map(([, , , accord]) => accord);
      expect(await colonne('SELECT affectation_id AS v FROM plans_enregistres ORDER BY cree_le')).toEqual(suivis);
      expect(await colonne('SELECT affectation_id AS v FROM lab_tests ORDER BY saisi_le')).toEqual(suivis);
      expect(await colonne('SELECT affectation_id AS v FROM programmes ORDER BY cree_le')).toEqual(
        suivis.map((s) => (s === 'suivi-2' ? s : null)),
      );
      expect(await colonne('SELECT affectation_id AS v FROM bilans_recuperation ORDER BY saisi_le')).toEqual(suivis);
      expect(await colonne('SELECT consentement_id AS v FROM bilans_recuperation ORDER BY saisi_le')).toEqual(accords);
      for (const [code, attendus] of [
        ['mots-cles', accords],
        ['charge-hausse', accords.map(() => null)],
      ] as const) {
        expect(
          await colonne(`SELECT consentement_id AS v FROM alertes_suivi WHERE code = '${code}' ORDER BY detectee_le`),
        ).toEqual(attendus);
      }

      // Une alerte ouverte par personne, code, jour, suivi et accord ; deux identifiants absents sont égaux.
      const ouvrir = (id: string, suivi: string | null, accord: string | null) =>
        sql(
          `INSERT INTO alertes_suivi (id, athlete_id, code, statut, fenetre_fin, detail, detectee_le, affectation_id, consentement_id)
           VALUES ($1, $2, 'mots-cles', 'detectee', '2026-12-21', 'Détail fictif.', now(), $3, $4)`,
          [id, ATHLETE, suivi, accord],
        );
      await ouvrir('o1', 'suivi-2', 'accord-1');
      await ouvrir('o2', 'suivi-2', 'accord-2');
      await ouvrir('o3', null, null);
      await expect(ouvrir('o4', 'suivi-2', 'accord-2')).rejects.toThrow(/alertes_suivi_ouverte_key/);
      await expect(ouvrir('o5', null, null)).rejects.toThrow(/alertes_suivi_ouverte_key/);
    } finally {
      client.release();
    }
  });
});
