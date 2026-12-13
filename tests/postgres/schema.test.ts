import { afterEach, beforeEach, expect, it } from 'vitest';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

const INSTANT = '2026-12-12T15:00:00.000Z';

decrireSiPostgres('contraintes du schéma PostgreSQL', () => {
  let base: SchemaDeTest;

  const executer = (sql: string, valeurs: unknown[] = []) => base.pool.query(sql, valeurs);

  /** Compte de test : identifiable comme tel (pseudo « test-… », adresse en example.test). */
  async function usager(id: string, pseudo = `test-${id}`, courriel = `${id}@example.test`): Promise<void> {
    await executer(
      `INSERT INTO usagers (id, pseudo, pseudo_normalise, courriel, mot_de_passe, profil_public, biographie, cree_le,
         politique_version, consentement_le, pays, age_minimum)
       VALUES ($1, $2, lower($2), $3, 'non-utilisé', false, '', $4, '2026-12-12', $4, 'CA-QC', 14)`,
      [id, pseudo, courriel, INSTANT],
    );
  }

  async function affectation(id: string, athleteId: string, statut: string, coachId = 'coach'): Promise<void> {
    await executer(
      `INSERT INTO affectations (id, coach_id, athlete_id, statut, proposee_le, proposee_par_id)
       VALUES ($1, $2, $3, $4, $5, 'equipe')`,
      [id, coachId, athleteId, statut, INSTANT],
    );
  }

  async function signalement(id: string, parId: string, statut = 'ouvert'): Promise<void> {
    await executer(
      `INSERT INTO signalements (id, signale_par_id, cible_type, cible_id, sortie_id, motif, precision_saisie, cree_le,
         statut, cible_supprimee)
       VALUES ($1, $2, 'membre', 'cible', NULL, 'autre', '', $3, $4, false)`,
      [id, parId, INSTANT, statut],
    );
  }

  async function compter(table: string): Promise<number> {
    const resultat = await executer(`SELECT count(*)::int AS n FROM ${table}`);
    return (resultat.rows[0] as { n: number }).n;
  }

  beforeEach(async () => {
    base = await creerSchemaDeTest();
    await usager('equipe');
    await usager('coach');
    await usager('athlete');
  });

  afterEach(async () => {
    await base.fermer();
  });

  it('une adresse et un pseudo normalisé ne servent qu’à un seul compte', async () => {
    await expect(usager('autre', 'test-autre', 'coach@example.test')).rejects.toMatchObject({
      code: '23505',
      constraint: 'usagers_courriel_key',
    });
    await expect(usager('autre', 'TEST-COACH', 'autre@example.test')).rejects.toMatchObject({
      code: '23505',
      constraint: 'usagers_pseudo_normalise_key',
    });
  });

  it('une athlète n’a qu’une affectation ouverte ; une affectation terminée ou refusée n’en bloque pas une autre', async () => {
    await affectation('a1', 'athlete', 'proposee');
    await expect(affectation('a2', 'athlete', 'active')).rejects.toMatchObject({
      code: '23505',
      constraint: 'affectations_une_ouverte_par_athlete',
    });
    await executer("UPDATE affectations SET statut = 'terminee' WHERE id = 'a1'");
    await affectation('a3', 'athlete', 'refusee');
    await affectation('a4', 'athlete', 'proposee');
    expect(await compter('affectations')).toBe(3);
  });

  it('un coach et son athlète sont deux comptes différents', async () => {
    await expect(affectation('a1', 'coach', 'proposee')).rejects.toMatchObject({
      code: '23514',
      constraint: 'affectations_deux_comptes',
    });
  });

  it('une personne n’a qu’un signalement ouvert par contenu ; une fois classé, elle peut signaler à nouveau', async () => {
    await signalement('s1', 'athlete');
    await expect(signalement('s2', 'athlete')).rejects.toMatchObject({
      code: '23505',
      constraint: 'signalements_un_ouvert_par_auteur_et_cible',
    });
    await executer("UPDATE signalements SET statut = 'classe' WHERE id = 's1'");
    await signalement('s3', 'athlete');
    expect(await compter('signalements')).toBe(2);
  });

  it('les valeurs hors des listes prévues sont refusées', async () => {
    await expect(affectation('a1', 'athlete', 'inconnu')).rejects.toMatchObject({ code: '23514' });
    await expect(
      executer(
        `INSERT INTO evenements_audit (id, cree_le, action, acteur_id, acteur_role, cible_type, cible_id)
         VALUES ('e1', $1, 'compte.pirater', 'equipe', 'administrateur', 'compte', 'coach')`,
        [INSTANT],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('supprimer un compte retire ses données liées et garde la trace d’équipe', async () => {
    await executer(`INSERT INTO sessions (empreinte, usager_id, cree_le, expire_le) VALUES ('e', 'athlete', $1, $1)`, [
      INSTANT,
    ]);
    const sortie = `INSERT INTO sorties (id, auteur_id, date_sortie, type_sortie, titre, distance_m, duree_s, denivele_m,
        notes, origine, partage, partage_le, masquee, cree_le, modifie_le)
      VALUES ($1, $2, '2026-12-12', 'course', 'Sortie de test', 5000, 1500, NULL, '', 'saisie', 'membres', $3, false, $3,
        $3)`;
    await executer(sortie, ['sortie-athlete', 'athlete', INSTANT]);
    await executer(sortie, ['sortie-coach', 'coach', INSTANT]);
    await executer(
      `INSERT INTO commentaires (id, sortie_id, auteur_id, texte, cree_le, masque)
       VALUES ('c1', 'sortie-coach', 'athlete', 'Commentaire de test', $1, false),
              ('c2', 'sortie-athlete', 'coach', 'Commentaire de test', $1, false)`,
      [INSTANT],
    );
    await executer(
      `INSERT INTO bravos (sortie_id, usager_id) VALUES ('sortie-coach', 'athlete'), ('sortie-athlete', 'coach')`,
    );
    await executer(`INSERT INTO blocages (auteur_id, cible_id, cree_le) VALUES ('athlete', 'equipe', $1)`, [INSTANT]);
    await executer(
      `INSERT INTO plans_enregistres (id, usager_id, cree_le, titre, plan) VALUES ('p1', 'athlete', $1, 'Plan', '{}')`,
      [INSTANT],
    );
    await executer(`INSERT INTO coachs (usager_id, accorde_le, accorde_par_id) VALUES ('coach', $1, 'equipe')`, [
      INSTANT,
    ]);
    await affectation('a1', 'athlete', 'active');
    await executer(
      `INSERT INTO programmes (id, coach_id, athlete_id, titre, contenu, statut, cree_le, modifie_le)
       VALUES ('pr1', 'coach', 'athlete', 'Programme de test', 'Texte de test', 'publie', $1, $1)`,
      [INSTANT],
    );
    await signalement('s1', 'athlete');
    await executer(
      `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le)
       VALUES ('k1', 'athlete', 'sante', '2026-12-13', $1)`,
      [INSTANT],
    );
    await executer(
      `INSERT INTO evenements_audit (id, cree_le, action, acteur_id, acteur_role, cible_type, cible_id)
       VALUES ('e1', $1, 'compte.supprimer', 'athlete', 'membre', 'compte', 'athlete')`,
      [INSTANT],
    );

    await executer(`DELETE FROM usagers WHERE id = 'athlete'`);

    expect(await compter('sessions')).toBe(0);
    expect((await executer('SELECT id FROM sorties')).rows).toEqual([{ id: 'sortie-coach' }]);
    expect(await compter('commentaires')).toBe(0);
    expect(await compter('bravos')).toBe(0);
    expect(await compter('blocages')).toBe(0);
    expect(await compter('plans_enregistres')).toBe(0);
    expect(await compter('affectations')).toBe(0);
    expect(await compter('programmes')).toBe(0);
    expect(await compter('signalements')).toBe(0);
    expect(await compter('consentements')).toBe(0);
    expect(await compter('coachs')).toBe(1);
    expect(await compter('evenements_audit')).toBe(1);
  });

  it('conformité : pays, âge minimal, accords et fréquence cardiaque restent dans leurs bornes', async () => {
    const pays = (valeur: string | null, id = 'athlete') =>
      executer(`UPDATE usagers SET pays = $1 WHERE id = $2`, [valeur, id]);
    await pays('FR');
    await pays('AUTRE');
    await pays(null);
    await expect(pays('fr')).rejects.toMatchObject({ code: '23514' });
    await expect(pays('France')).rejects.toMatchObject({ code: '23514' });

    const age = (valeur: number | null) =>
      executer(`UPDATE usagers SET age_minimum = $1 WHERE id = 'athlete'`, [valeur]);
    await age(13);
    await age(16);
    await expect(age(12)).rejects.toMatchObject({ code: '23514' });
    await expect(age(17)).rejects.toMatchObject({ code: '23514' });
    await expect(age(null)).rejects.toMatchObject({ code: '23502' });

    const accord = (id: string, type = 'sante', retireLe: string | null = null) =>
      executer(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, retire_le)
         VALUES ($1, 'athlete', $2, '2026-12-13', $3, $4)`,
        [id, type, INSTANT, retireLe],
      );
    await accord('k1');
    await accord('k2', 'avertissement-coaching');
    await expect(accord('k3')).rejects.toMatchObject({ code: '23505', constraint: 'consentements_actif_unique' });
    await accord('k4', 'sante', '2026-12-13T10:00:00.000Z');
    await expect(accord('k5', 'sante', '2026-12-01T10:00:00.000Z')).rejects.toMatchObject({
      code: '23514',
      constraint: 'consentements_retrait_apres_accord',
    });
    await expect(accord('k6', 'publicite')).rejects.toMatchObject({ code: '23514' });

    const sortie = (id: string, moyenne: number | null, max: number | null) =>
      executer(
        `INSERT INTO sorties (id, auteur_id, date_sortie, type_sortie, titre, distance_m, duree_s, denivele_m, notes,
           fc_moyenne, fc_max, origine, partage, partage_le, masquee, cree_le, modifie_le)
         VALUES ($1, 'athlete', '2026-12-12', 'facile', 'Sortie de test', 5000, 1500, NULL, '', $2, $3, 'fichier',
           'prive', NULL, false, $4, $4)`,
        [id, moyenne, max, INSTANT],
      );
    await sortie('s-ok', 150, 180);
    await sortie('s-vide', null, null);
    await sortie('s-moyenne', 150, null);
    await expect(sortie('s-bas', 24, null)).rejects.toMatchObject({ code: '23514' });
    await expect(sortie('s-haut', null, 251)).rejects.toMatchObject({ code: '23514' });
    await expect(sortie('s-inverse', 170, 160)).rejects.toMatchObject({
      code: '23514',
      constraint: 'sorties_fc_max_au_moins_moyenne',
    });
  });

  it('le plan garde son texte JSON tel quel, ordre des clés compris', async () => {
    const plan = '{"z":1,"a":{"y":[1,2],"b":null},"exemple":true}';
    await executer(
      `INSERT INTO plans_enregistres (id, usager_id, cree_le, titre, plan) VALUES ('p1', 'athlete', $1, 'Plan', $2)`,
      [INSTANT, plan],
    );
    const lu = await executer(`SELECT plan::text AS texte FROM plans_enregistres WHERE id = 'p1'`);
    expect((lu.rows[0] as { texte: string }).texte).toBe(plan);
  });
});
