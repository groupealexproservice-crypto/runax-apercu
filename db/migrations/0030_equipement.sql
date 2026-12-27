-- 0030 · Équipement de course : les chaussures d'une personne, et les sorties faites avec chacune.
--
-- - Deux tables à part, et non une colonne de sorties : ce que lisent un coach, l'équipe ou la communauté d'une sortie
--   ne peut pas emporter l'équipement par mégarde.
-- - La distance d'une paire n'est jamais gardée : elle se calcule depuis le journal, plus ce qu'elle avait déjà couru.
-- - Une sortie se fait avec une seule paire. Supprimer la sortie, la paire ou le compte retire le lien.

CREATE TABLE chaussures (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  nom text NOT NULL CHECK (char_length(nom) <= 60),
  distance_initiale_m integer NOT NULL CHECK (distance_initiale_m >= 0),
  ajoutee_le timestamptz NOT NULL,
  rangee_le timestamptz
);
CREATE INDEX chaussures_usager_idx ON chaussures (usager_id);

CREATE TABLE sorties_chaussures (
  sortie_id text PRIMARY KEY REFERENCES sorties (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  chaussure_id text NOT NULL REFERENCES chaussures (id) ON DELETE CASCADE
);
CREATE INDEX sorties_chaussures_usager_idx ON sorties_chaussures (usager_id);
CREATE INDEX sorties_chaussures_chaussure_idx ON sorties_chaussures (chaussure_id);
