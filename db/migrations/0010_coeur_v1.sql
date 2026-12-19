-- 0010 · Cœur V1 : profil coureur, abonnement coaching, événements de paiement, ressenti et RPE, messages Athlète ↔ Coach.
--
-- Ajout seulement. Les sorties déjà en base reçoivent un ressenti vide et un RPE nul.
-- Les liens vers un compte partent avec lui.

ALTER TABLE sorties ADD COLUMN ressenti text NOT NULL DEFAULT '';
ALTER TABLE sorties ADD COLUMN rpe smallint;
ALTER TABLE sorties ADD CONSTRAINT sorties_rpe_check CHECK (rpe IS NULL OR (rpe >= 1 AND rpe <= 10));

CREATE TABLE profils_coureur (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  discipline text NOT NULL,
  objectif text NOT NULL,
  niveau text NOT NULL,
  volume_hebdo_min integer NOT NULL,
  disponibilites text NOT NULL,
  historique text NOT NULL,
  mis_a_jour_le timestamptz NOT NULL,
  CONSTRAINT profils_coureur_volume_check CHECK (volume_hebdo_min >= 0 AND volume_hebdo_min <= 1200)
);

CREATE TABLE abonnements (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  statut text NOT NULL,
  client_stripe text,
  abonnement_stripe text,
  mis_a_jour_le timestamptz NOT NULL,
  CONSTRAINT abonnements_statut_check CHECK (statut IN ('aucun', 'incomplet', 'actif', 'impaye', 'resilie'))
);
CREATE UNIQUE INDEX abonnements_client_stripe_key ON abonnements (client_stripe) WHERE client_stripe IS NOT NULL;

CREATE TABLE evenements_paiement (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  type_evenement text NOT NULL,
  recu_le timestamptz NOT NULL
);

CREATE TABLE messages_coach (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  coach_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  texte text NOT NULL,
  cree_le timestamptz NOT NULL,
  CONSTRAINT messages_coach_roles_check CHECK (athlete_id <> coach_id)
);
CREATE INDEX messages_coach_fil_idx ON messages_coach (athlete_id, coach_id);
