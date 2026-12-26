-- 0027 · Mémoire du coach déterministe. Ajout seulement.
-- Les questions et réponses restent celles de la personne. Aucune donnée Strava n'y entre.

CREATE TABLE coach_echanges (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 400),
  reponse text NOT NULL CHECK (char_length(reponse) BETWEEN 1 AND 2000),
  intention text NOT NULL CHECK (char_length(intention) <= 40),
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);
CREATE INDEX coach_echanges_usager_cree_idx ON coach_echanges (usager_id, cree_le);
