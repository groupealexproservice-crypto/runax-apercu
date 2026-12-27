-- 0029 · Appartenance par identifiant : à quel suivi et à quel accord « récupération » se rattache une donnée.
--
-- Jusqu'ici, les dates seules séparaient les suivis et les versions d'accord : une horloge figée ou reculée les
-- confondait, et corriger une sortie rajeunissait sa note. L'identifiant d'une affectation ou d'un accord ne change
-- jamais et ne ressert pas.
--
-- - affectation_id : suivi pendant lequel la ligne a été écrite ; null hors de tout suivi, ou quand on l'ignore.
-- - consentement_id : accord « récupération » en cours à ce moment, pour une donnée de santé ; null sinon.
--   Une ligne sans identifiant n'est jamais montrée au coach ; la personne garde toujours les siennes.
-- - Pas de clé étrangère : l'identifiant reste comme preuve après la suppression d'un compte de coach, et il n'est
--   que comparé. L'appartenance à la personne garde, elle, sa clé étrangère.
-- - sorties.accords_notes : accord en cours quand le ressenti, puis les notes, ont été écrits. Changer la distance ou
--   le titre n'y touche pas. Pour les sorties d'avant, on l'ignore : null.
-- - partages_suivi : ce que la personne choisit de montrer d'avant un suivi, par catégorie. Un retrait garde la ligne.
-- - Une alerte ouverte par personne, code et jour, pour chaque suivi et chaque accord, et non plus en tout.
--
-- Reprise : une ligne existante est rattachée au suivi et à l'accord dont la période la contient strictement, s'il n'y
-- en a qu'un (HAVING count(*) = 1). Aucune période, ou plusieurs qui se chevauchent : elle reste sans identifiant. La
-- course visée n'a pas de date de saisie, elle reste donc sans suivi. Aucune ligne n'est supprimée, aucune date n'est
-- changée. Même règle pour un fichier JSON : lib/serveur/rattachement.ts.

ALTER TABLE programmes ADD COLUMN affectation_id text;
ALTER TABLE lab_avis ADD COLUMN affectation_id text;
ALTER TABLE messages_coach ADD COLUMN affectation_id text, ADD COLUMN consentement_id text;
ALTER TABLE alertes_suivi ADD COLUMN affectation_id text, ADD COLUMN consentement_id text;
ALTER TABLE bilans_recuperation ADD COLUMN affectation_id text, ADD COLUMN consentement_id text;
ALTER TABLE sorties ADD COLUMN accords_notes jsonb;
ALTER TABLE sorties ADD COLUMN affectation_id text;
ALTER TABLE plans_enregistres ADD COLUMN affectation_id text;
ALTER TABLE lab_tests ADD COLUMN affectation_id text;
ALTER TABLE lab_courses ADD COLUMN affectation_id text;

CREATE TABLE partages_suivi (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  affectation_id text NOT NULL,
  categorie text NOT NULL CONSTRAINT partages_suivi_categorie_check
    CHECK (categorie IN ('journal', 'plans', 'tests', 'objectif', 'sommeil')),
  accorde_le timestamptz NOT NULL,
  retire_le timestamptz
);
CREATE INDEX partages_suivi_usager_idx ON partages_suivi (usager_id);
CREATE UNIQUE INDEX partages_suivi_en_cours_key ON partages_suivi (affectation_id, categorie) WHERE retire_le IS NULL;

UPDATE programmes p SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.coach_id = p.coach_id AND a.athlete_id = p.athlete_id AND a.statut IN ('active', 'terminee')
    AND p.cree_le > a.repondue_le AND (a.terminee_le IS NULL OR p.cree_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE lab_avis v SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.coach_id = v.coach_id AND a.athlete_id = v.athlete_id AND a.statut IN ('active', 'terminee')
    AND v.cree_le > a.repondue_le AND (a.terminee_le IS NULL OR v.cree_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE messages_coach m SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.coach_id = m.coach_id AND a.athlete_id = m.athlete_id AND a.statut IN ('active', 'terminee')
    AND m.cree_le > a.repondue_le AND (a.terminee_le IS NULL OR m.cree_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE alertes_suivi s SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.athlete_id = s.athlete_id AND a.statut IN ('active', 'terminee')
    AND s.detectee_le > a.repondue_le AND (a.terminee_le IS NULL OR s.detectee_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE bilans_recuperation b SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.athlete_id = b.athlete_id AND a.statut IN ('active', 'terminee')
    AND b.saisi_le > a.repondue_le AND (a.terminee_le IS NULL OR b.saisi_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE sorties s SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.athlete_id = s.auteur_id AND a.statut IN ('active', 'terminee')
    AND s.cree_le > a.repondue_le AND (a.terminee_le IS NULL OR s.cree_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE plans_enregistres p SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.athlete_id = p.usager_id AND a.statut IN ('active', 'terminee')
    AND p.cree_le > a.repondue_le AND (a.terminee_le IS NULL OR p.cree_le < a.terminee_le)
  HAVING count(*) = 1
);
UPDATE lab_tests t SET affectation_id = (
  SELECT min(a.id) FROM affectations a
  WHERE a.athlete_id = t.usager_id AND a.statut IN ('active', 'terminee')
    AND t.saisi_le > a.repondue_le AND (a.terminee_le IS NULL OR t.saisi_le < a.terminee_le)
  HAVING count(*) = 1
);

UPDATE messages_coach m SET consentement_id = (
  SELECT min(c.id) FROM consentements c
  WHERE c.usager_id = m.athlete_id AND c.type_consentement = 'recuperation'
    AND m.cree_le > c.accorde_le AND (c.retire_le IS NULL OR m.cree_le < c.retire_le)
  HAVING count(*) = 1
)
WHERE m.alerte_code IN ('mots-cles', 'fatigue-elevee', 'sommeil-bas', 'surcharge-combinee', 'fatigue-persistante');
UPDATE alertes_suivi s SET consentement_id = (
  SELECT min(c.id) FROM consentements c
  WHERE c.usager_id = s.athlete_id AND c.type_consentement = 'recuperation'
    AND s.detectee_le > c.accorde_le AND (c.retire_le IS NULL OR s.detectee_le < c.retire_le)
  HAVING count(*) = 1
)
WHERE s.code IN ('mots-cles', 'fatigue-elevee', 'sommeil-bas', 'surcharge-combinee', 'fatigue-persistante');
UPDATE bilans_recuperation b SET consentement_id = (
  SELECT min(c.id) FROM consentements c
  WHERE c.usager_id = b.athlete_id AND c.type_consentement = 'recuperation'
    AND b.saisi_le > c.accorde_le AND (c.retire_le IS NULL OR b.saisi_le < c.retire_le)
  HAVING count(*) = 1
);

DROP INDEX alertes_suivi_ouverte_key;
CREATE UNIQUE INDEX alertes_suivi_ouverte_key
  ON alertes_suivi (athlete_id, code, fenetre_fin, affectation_id, consentement_id) NULLS NOT DISTINCT
  WHERE statut IN ('detectee', 'a_valider_coach');
