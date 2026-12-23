import { afterEach, beforeEach, expect, it } from 'vitest';
import { IDS_REGLES, TYPES_CIBLE_DECISION } from '@/lib/domain/moderation';
import { ACTIONS_AUDIT, TYPES_CIBLE_AUDIT } from '@/lib/serveur/migration/valeurs';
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
    await executer("UPDATE signalements SET statut = 'classe', ferme_le = cree_le WHERE id = 's1'");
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
      `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, langue)
       VALUES ('k1', 'athlete', 'sante', '2026-12-13', $1, 'fr')`,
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

    const accord = (id: string, type = 'sante', retireLe: string | null = null, langue: string | null = 'fr') =>
      executer(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, retire_le, langue)
         VALUES ($1, 'athlete', $2, '2026-12-13', $3, $4, $5)`,
        [id, type, INSTANT, retireLe, langue],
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
    // Langue du texte lu (migration 0018) : le français ou l'anglais, toujours donnée ; la colonne n'a pas de valeur
    // par défaut, une écriture qui l'oublierait est refusée.
    const retrait = '2026-12-14T10:00:00.000Z';
    await accord('k7', 'sante', retrait, 'en');
    await expect(accord('k8', 'sante', retrait, 'de')).rejects.toMatchObject({ code: '23514' });
    await expect(accord('k9', 'sante', retrait, 'EN')).rejects.toMatchObject({ code: '23514' });
    await expect(accord('k10', 'sante', retrait, null)).rejects.toMatchObject({ code: '23502' });
    await expect(
      executer(
        `INSERT INTO consentements (id, usager_id, type_consentement, version, accorde_le, retire_le)
         VALUES ('k11', 'athlete', 'sante', '2026-12-13', $1, $2)`,
        [INSTANT, retrait],
      ),
    ).rejects.toMatchObject({ code: '23502' });
    const langues = await executer(`SELECT id, langue FROM consentements ORDER BY id`);
    expect(langues.rows).toEqual([
      { id: 'k1', langue: 'fr' },
      { id: 'k2', langue: 'fr' },
      { id: 'k4', langue: 'fr' },
      { id: 'k7', langue: 'en' },
    ]);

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

  it('modération : un signalement fermé est daté ; une décision garde des dates et des textes cohérents', async () => {
    await signalement('g1', 'athlete');
    const fermer = (statut: string, fermeLe: string | null) =>
      executer(`UPDATE signalements SET statut = $1, ferme_le = $2 WHERE id = 'g1'`, [statut, fermeLe]);
    await expect(fermer('traite', null)).rejects.toMatchObject({ constraint: 'signalements_ferme_si_traite' });
    await expect(fermer('ouvert', INSTANT)).rejects.toMatchObject({ constraint: 'signalements_ferme_si_traite' });
    await expect(fermer('traite', '2026-12-01T00:00:00.000Z')).rejects.toMatchObject({
      constraint: 'signalements_fermeture_apres_creation',
    });
    await fermer('traite', INSTANT);

    const PLUS_TARD = '2026-12-12T18:00:00.000Z';
    const valide = {
      id: 'd1',
      signalement_id: 'g1',
      cible_type: 'sortie',
      cible_id: 'sortie-1',
      sortie_id: 'sortie-1',
      auteur_id: 'athlete',
      regle: 'spam',
      explication: 'Texte de test.',
      decide_le: INSTANT,
      etat: 'en-vigueur',
      levee_le: null as string | null,
      contestation: 'aucune',
      contestation_texte: '',
      conteste_le: null as string | null,
      reponse: '',
      repondu_le: null as string | null,
      pseudo_remplace: false,
      ancien_pseudo: '',
      pseudo_attribue: '',
      presentation_retiree: false,
      ancienne_presentation: '',
    };
    const decision = (champs: Partial<typeof valide> = {}) => {
      const ligne = { ...valide, ...champs };
      const colonnes = Object.keys(ligne);
      return executer(
        `INSERT INTO decisions_moderation (${colonnes.join(', ')})
         VALUES (${colonnes.map((_, i) => `$${i + 1}`).join(', ')})`,
        Object.values(ligne),
      );
    };
    const contestee = { contestation_texte: 'Texte de test.', conteste_le: PLUS_TARD };
    const refus: [Partial<typeof valide>, string][] = [
      [{ sortie_id: 'autre' }, 'decisions_sortie_de_la_cible'],
      [{ etat: 'levee' }, 'decisions_levee_datee'],
      [{ levee_le: PLUS_TARD }, 'decisions_levee_datee'],
      [{ etat: 'levee', levee_le: '2026-12-01T00:00:00.000Z' }, 'decisions_levee_apres_decision'],
      [{ contestation: 'ouverte', conteste_le: PLUS_TARD }, 'decisions_contestation_coherente'],
      [{ contestation_texte: 'Texte de test.' }, 'decisions_contestation_coherente'],
      [
        { ...contestee, contestation: 'ouverte', conteste_le: '2026-12-01T00:00:00.000Z' },
        'decisions_contestation_apres_decision',
      ],
      [{ ...contestee, contestation: 'rejetee', repondu_le: PLUS_TARD }, 'decisions_reponse_coherente'],
      [{ ...contestee, contestation: 'ouverte', reponse: 'Réponse de test.' }, 'decisions_reponse_coherente'],
      [
        { ...contestee, contestation: 'rejetee', reponse: 'Réponse de test.', repondu_le: INSTANT },
        'decisions_reponse_apres_contestation',
      ],
      [
        { ...contestee, contestation: 'acceptee', reponse: 'Réponse de test.', repondu_le: PLUS_TARD },
        'decisions_acceptee_levee',
      ],
    ];
    for (const [champs, contrainte] of refus) {
      await expect(decision(champs), contrainte).rejects.toMatchObject({ code: '23514', constraint: contrainte });
    }
    await expect(decision({ regle: 'autre' })).rejects.toMatchObject({ code: '23514' });
    await expect(decision({ explication: '' })).rejects.toMatchObject({ code: '23514' });
    await expect(decision({ cible_type: 'autre' })).rejects.toMatchObject({
      code: '23514',
      constraint: 'decisions_moderation_cible_type_check',
    });
    // Une décision sur une sortie ou un commentaire ne porte aucune mesure de profil.
    await expect(
      decision({ pseudo_remplace: true, ancien_pseudo: 'test-ancien', pseudo_attribue: 'membre-0a1b2c' }),
    ).rejects.toMatchObject({ code: '23514', constraint: 'decisions_mesures_de_profil' });

    // Une seule décision en vigueur par contenu ; une décision levée n'en bloque pas une nouvelle.
    await decision();
    await expect(decision({ id: 'd2' })).rejects.toMatchObject({
      code: '23505',
      constraint: 'decisions_une_en_vigueur_par_cible',
    });
    await decision({ id: 'd3', cible_type: 'commentaire', cible_id: 'commentaire-1' });
    await executer(`UPDATE decisions_moderation SET etat = 'levee', levee_le = $1 WHERE id = 'd1'`, [PLUS_TARD]);
    await decision({ id: 'd4' });
    await decision({
      ...contestee,
      id: 'd5',
      cible_id: 'sortie-2',
      sortie_id: 'sortie-2',
      etat: 'levee',
      levee_le: PLUS_TARD,
      contestation: 'acceptee',
      reponse: 'Réponse de test.',
      repondu_le: PLUS_TARD,
    });
    expect(await compter('decisions_moderation')).toBe(4);

    // Le signalement d'origine peut disparaître ; la décision part avec le compte de l'auteur.
    await executer(`DELETE FROM signalements WHERE id = 'g1'`);
    expect(await compter('decisions_moderation')).toBe(4);
    await executer(`DELETE FROM usagers WHERE id = 'athlete'`);
    expect(await compter('decisions_moderation')).toBe(0);
  });

  it('modération des profils : la décision vise le compte de son auteur, sans sortie, avec des mesures cohérentes', async () => {
    await signalement('g1', 'equipe');
    const valide = {
      id: 'p1',
      signalement_id: 'g1',
      cible_type: 'membre',
      cible_id: 'athlete',
      sortie_id: null as string | null,
      auteur_id: 'athlete',
      regle: 'respect',
      explication: 'Texte de test.',
      decide_le: INSTANT,
      etat: 'en-vigueur',
      levee_le: null as string | null,
      pseudo_remplace: true,
      ancien_pseudo: 'test-ancien',
      pseudo_attribue: 'membre-0a1b2c',
      presentation_retiree: true,
      ancienne_presentation: 'Présentation de test.',
    };
    const decision = (champs: Partial<typeof valide> = {}) => {
      const ligne = { ...valide, ...champs };
      const colonnes = Object.keys(ligne);
      return executer(
        `INSERT INTO decisions_moderation (${colonnes.join(', ')}, contestation, contestation_texte, reponse)
         VALUES (${colonnes.map((_, i) => `$${i + 1}`).join(', ')}, 'aucune', '', '')`,
        Object.values(ligne),
      );
    };
    const sansMesure = {
      pseudo_remplace: false,
      ancien_pseudo: '',
      pseudo_attribue: '',
      presentation_retiree: false,
      ancienne_presentation: '',
    };
    const refus: [Partial<typeof valide>, string][] = [
      [{ sortie_id: 'sortie-1' }, 'decisions_sortie_selon_cible'],
      [{ cible_id: 'coach' }, 'decisions_profil_de_l_auteur'],
      [sansMesure, 'decisions_mesures_de_profil'],
      // Pseudo remplacé sans pseudo attribué, ou pseudo gardé sans remplacement.
      [{ pseudo_attribue: '' }, 'decisions_pseudo_coherent'],
      [{ pseudo_remplace: false, pseudo_attribue: '' }, 'decisions_pseudo_coherent'],
      // Tant que la décision est en vigueur, le pseudo retiré est gardé pour que personne ne le reprenne.
      [{ ancien_pseudo: '' }, 'decisions_pseudo_garde_en_vigueur'],
      [{ presentation_retiree: false }, 'decisions_presentation_coherente'],
    ];
    for (const [champs, contrainte] of refus) {
      await expect(decision(champs), contrainte).rejects.toMatchObject({ code: '23514', constraint: contrainte });
    }

    // Plusieurs décisions peuvent viser le même profil en même temps.
    await decision();
    await decision({ id: 'p2', ...sansMesure, presentation_retiree: true });
    await decision({
      id: 'p3',
      ...sansMesure,
      pseudo_remplace: true,
      ancien_pseudo: 'test-autre',
      pseudo_attribue: 'membre-3d4e5f',
    });
    // Levée après une contestation acceptée : le pseudo n'est plus gardé ; la présentation peut avoir été effacée.
    await decision({ id: 'p4', etat: 'levee', levee_le: INSTANT, ancien_pseudo: '', ancienne_presentation: '' });
    expect(await compter('decisions_moderation')).toBe(4);
    await expect(executer(`UPDATE decisions_moderation SET ancien_pseudo = '' WHERE id = 'p1'`)).rejects.toMatchObject({
      constraint: 'decisions_pseudo_garde_en_vigueur',
    });
    await executer(`UPDATE decisions_moderation SET ancienne_presentation = '' WHERE id = 'p1'`);

    // Les pseudos retirés en vigueur, dans l'ordre des décisions, avec leur index partiel.
    const retires = await executer(
      `SELECT ancien_pseudo FROM decisions_moderation WHERE pseudo_remplace AND etat = 'en-vigueur' ORDER BY ordre`,
    );
    expect(retires.rows.map((r: { ancien_pseudo: string }) => r.ancien_pseudo)).toEqual(['test-ancien', 'test-autre']);
    const index = await executer(`SELECT indexname FROM pg_indexes WHERE tablename = 'decisions_moderation'`);
    expect(index.rows.map((r: { indexname: string }) => r.indexname)).toContain('decisions_pseudos_retires_idx');

    // La décision part avec le compte de la personne visée.
    await executer(`DELETE FROM usagers WHERE id = 'athlete'`);
    expect(await compter('decisions_moderation')).toBe(0);
  });

  it('les listes du journal et des décisions suivent celles de l’application', async () => {
    const valeurs = async (table: string, contrainte: string) => {
      const lu = await executer(
        `SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
         WHERE conrelid = $1::regclass AND conname = $2`,
        [table, contrainte],
      );
      const definition = (lu.rows[0] as { definition: string }).definition;
      return [...definition.matchAll(/'([^']+)'::text/g)].map((m) => m[1]).sort();
    };
    expect(await valeurs('evenements_audit', 'evenements_audit_action_check')).toEqual([...ACTIONS_AUDIT].sort());
    expect(await valeurs('evenements_audit', 'evenements_audit_cible_type_check')).toEqual(
      [...TYPES_CIBLE_AUDIT].sort(),
    );
    expect(await valeurs('decisions_moderation', 'decisions_moderation_cible_type_check')).toEqual(
      [...TYPES_CIBLE_DECISION].sort(),
    );
  });

  it('avis d’incident : envoi daté et compté, comptes choisis cohérents, messages rattachés à leur avis', async () => {
    const PLUS_TARD = '2026-12-12T18:00:00.000Z';
    const valide = {
      id: 'a1',
      cree_le: INSTANT,
      statut: 'brouillon',
      cible: 'choisis',
      destinataires: ['athlete'] as (string | null)[],
      contenu: JSON.stringify({ fr: { circonstances: 'Texte de test.' }, en: { circonstances: 'Test text.' } }),
      envoye_le: null as string | null,
      nombre: null as number | null,
    };
    const avis = (champs: Partial<typeof valide> = {}) => {
      const ligne = { ...valide, ...champs };
      const colonnes = Object.keys(ligne);
      return executer(
        `INSERT INTO avis_incidents (${colonnes.join(', ')})
         VALUES (${colonnes.map((_, i) => `$${i + 1}`).join(', ')})`,
        Object.values(ligne),
      );
    };
    const envoye = { statut: 'envoye', destinataires: [], envoye_le: PLUS_TARD, nombre: 2 };
    const refus: [Partial<typeof valide>, string][] = [
      [{ statut: 'envoye', destinataires: [] }, 'avis_incidents_envoi_coherent'],
      [{ envoye_le: PLUS_TARD }, 'avis_incidents_envoi_coherent'],
      [{ nombre: 1 }, 'avis_incidents_envoi_coherent'],
      [{ ...envoye, nombre: null }, 'avis_incidents_envoi_coherent'],
      [{ ...envoye, envoye_le: '2026-12-01T00:00:00.000Z' }, 'avis_incidents_envoi_apres_creation'],
      [{ destinataires: [] }, 'avis_incidents_destinataires_coherents'],
      [{ cible: 'tous' }, 'avis_incidents_destinataires_coherents'],
      [{ ...envoye, destinataires: ['athlete'] }, 'avis_incidents_destinataires_coherents'],
      [{ destinataires: ['athlete', null] }, 'avis_incidents_destinataires_coherents'],
    ];
    for (const [champs, contrainte] of refus) {
      await expect(avis(champs), contrainte).rejects.toMatchObject({ code: '23514', constraint: contrainte });
    }
    await expect(avis({ statut: 'autre' })).rejects.toMatchObject({ code: '23514' });
    await expect(avis({ cible: 'autre' })).rejects.toMatchObject({ code: '23514' });
    await expect(avis({ contenu: '["Texte de test."]' })).rejects.toMatchObject({ code: '23514' });
    await expect(avis({ ...envoye, nombre: -1 })).rejects.toMatchObject({ code: '23514' });
    await avis();
    await avis({ id: 'a2', cible: 'tous', destinataires: [] });
    await avis({ ...envoye, id: 'a3' });
    await expect(avis({ id: 'a3', cible: 'tous', destinataires: [] })).rejects.toMatchObject({
      code: '23505',
      constraint: 'avis_incidents_pkey',
    });

    // Seul le modèle « avis-incident » renvoie à un avis, et toujours à un avis qui existe.
    const message = (id: string, usagerId: string, modele: string, avisId: string | null) =>
      executer(
        `INSERT INTO courriels (id, modele, usager_id, cree_le, a_envoyer_le, perime_le, statut, tentatives, avis_id)
         VALUES ($1, $2, $3, $4, $4, $5, 'en-attente', 0, $6)`,
        [id, modele, usagerId, PLUS_TARD, '2027-01-11T18:00:00.000Z', avisId],
      );
    await expect(message('m1', 'athlete', 'avis-incident', null)).rejects.toMatchObject({
      code: '23514',
      constraint: 'courriels_avis_incident',
    });
    await expect(message('m1', 'athlete', 'verification', 'a3')).rejects.toMatchObject({
      code: '23514',
      constraint: 'courriels_avis_incident',
    });
    await expect(message('m1', 'athlete', 'avis-incident', 'absent')).rejects.toMatchObject({
      code: '23503',
      constraint: 'courriels_avis_id_fkey',
    });
    await message('m1', 'athlete', 'avis-incident', 'a3');
    await message('m2', 'coach', 'avis-incident', 'a3');

    // Un compte supprimé emporte ses messages, pas l'avis ; l'avis retiré emporte les siens.
    await executer(`DELETE FROM usagers WHERE id = 'athlete'`);
    expect(await compter('courriels')).toBe(1);
    expect(await compter('avis_incidents')).toBe(3);
    await executer(`DELETE FROM avis_incidents WHERE id = 'a3'`);
    expect(await compter('courriels')).toBe(0);
  });

  it('la liste des règles de la base suit celle de l’application', async () => {
    const lu = await executer(
      `SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
       WHERE conrelid = 'decisions_moderation'::regclass AND conname = 'decisions_moderation_regle_check'`,
    );
    const definition = (lu.rows[0] as { definition: string }).definition;
    const enBase = [...definition.matchAll(/'([^']+)'::text/g)].map((m) => m[1]).sort();
    expect(enBase).toEqual([...IDS_REGLES].sort());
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
