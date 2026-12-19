-- 0017 · Clubs, challenges, événements et leurs signalements.
-- Les classements ne sont pas stockés : ils se calculent sur les sorties explicitement partagées.

CREATE TABLE clubs (
  id text PRIMARY KEY,
  nom text NOT NULL,
  description text NOT NULL,
  createur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  masque boolean NOT NULL DEFAULT false,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT clubs_nom_check CHECK (char_length(nom) BETWEEN 3 AND 80),
  CONSTRAINT clubs_description_check CHECK (char_length(description) <= 500)
);

CREATE TABLE club_membres (
  club_id text NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'membre')),
  rejoint_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (club_id, usager_id)
);

CREATE TABLE challenges (
  id text PRIMARY KEY,
  club_id text REFERENCES clubs (id) ON DELETE CASCADE,
  titre text NOT NULL,
  description text NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  createur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  masque boolean NOT NULL DEFAULT false,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT challenges_titre_check CHECK (char_length(titre) BETWEEN 3 AND 80),
  CONSTRAINT challenges_description_check CHECK (char_length(description) <= 500),
  CONSTRAINT challenges_dates_check CHECK (fin >= debut)
);

CREATE TABLE challenge_participants (
  challenge_id text NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  rejoint_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (challenge_id, usager_id)
);

CREATE TABLE evenements_sportifs (
  id text PRIMARY KEY,
  titre text NOT NULL,
  lieu text NOT NULL,
  debut_le date NOT NULL,
  description text NOT NULL,
  createur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  masque boolean NOT NULL DEFAULT false,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT evenements_sportifs_titre_check CHECK (char_length(titre) BETWEEN 3 AND 80),
  CONSTRAINT evenements_sportifs_lieu_check CHECK (char_length(lieu) BETWEEN 2 AND 80),
  CONSTRAINT evenements_sportifs_description_check CHECK (char_length(description) <= 500)
);

CREATE TABLE evenement_participants (
  evenement_id text NOT NULL REFERENCES evenements_sportifs (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  rejoint_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (evenement_id, usager_id)
);

CREATE TABLE signalements_social (
  id text PRIMARY KEY,
  signale_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cible_type text NOT NULL CHECK (cible_type IN ('club', 'challenge', 'evenement')),
  cible_id text NOT NULL,
  motif text NOT NULL,
  precision text NOT NULL,
  cree_le timestamptz NOT NULL,
  statut text NOT NULL CHECK (statut IN ('ouvert', 'traite', 'classe')),
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT signalements_social_precision_check CHECK (char_length(precision) <= 500)
);

CREATE UNIQUE INDEX signalements_social_ouvert_idx
  ON signalements_social (signale_par_id, cible_type, cible_id)
  WHERE statut = 'ouvert' AND signale_par_id IS NOT NULL;
