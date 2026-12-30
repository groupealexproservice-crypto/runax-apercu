-- 0040 · Laboratoire : conditions d'une sortie, comparaisons gardées, rapports figés et leur partage avec le coach.
--
-- - lab_conditions : température et vent d'une sortie, notés à la main. Une ligne par sortie, jamais vide.
-- - lab_comparaisons : deux sorties gardées ensemble, avec une note. Le plus petit identifiant d'abord : une même paire
--   n'a qu'une ligne, quel que soit l'ordre choisi à l'écran.
-- - lab_rapports : les chiffres d'une période, figés le jour où le rapport est fait. `contenu` n'a que des nombres, des
--   dates et des codes, sans fréquence cardiaque ni texte. `note` reste à la personne : elle n'est pas dans `contenu`.
-- - lab_rapports_partages : ce que la personne montre à son coach, un rapport à la fois, pour un seul suivi. Un retrait
--   garde la ligne et sa date. Un rapport a au plus un partage ouvert.
-- - affectation_id : pas de clé étrangère, comme en 0029. L'identifiant n'est que comparé, et reste comme preuve.
-- - Aucune contrainte entre accorde_le et retire_le : un retrait doit réussir même avec une horloge en retard.

CREATE TABLE lab_conditions (
  sortie_id text PRIMARY KEY REFERENCES sorties (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  temperature_c integer CONSTRAINT lab_conditions_temperature_c_check CHECK (temperature_c BETWEEN -40 AND 50),
  vent text CONSTRAINT lab_conditions_vent_check CHECK (vent IN ('nul', 'modere', 'fort')),
  modifie_le timestamptz NOT NULL,
  CONSTRAINT lab_conditions_presence_check CHECK (temperature_c IS NOT NULL OR vent IS NOT NULL)
);
CREATE INDEX lab_conditions_usager_idx ON lab_conditions (usager_id);

CREATE TABLE lab_comparaisons (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  sortie_a_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  sortie_b_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  note text NOT NULL CHECK (char_length(note) <= 300),
  cree_le timestamptz NOT NULL,
  CONSTRAINT lab_comparaisons_paire_check CHECK (sortie_a_id COLLATE "C" < sortie_b_id COLLATE "C"),
  CONSTRAINT lab_comparaisons_paire_key UNIQUE (sortie_a_id, sortie_b_id)
);
CREATE INDEX lab_comparaisons_usager_idx ON lab_comparaisons (usager_id);
CREATE INDEX lab_comparaisons_sortie_b_idx ON lab_comparaisons (sortie_b_id);

CREATE TABLE lab_rapports (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  titre text NOT NULL CHECK (char_length(titre) <= 80),
  note text NOT NULL CHECK (char_length(note) <= 1000),
  debut date NOT NULL,
  fin date NOT NULL,
  contenu json NOT NULL,
  cree_le timestamptz NOT NULL,
  CONSTRAINT lab_rapports_periode_check CHECK (fin >= debut)
);
CREATE INDEX lab_rapports_usager_idx ON lab_rapports (usager_id);

CREATE TABLE lab_rapports_partages (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  rapport_id text NOT NULL REFERENCES lab_rapports (id) ON DELETE CASCADE,
  affectation_id text NOT NULL,
  accorde_le timestamptz NOT NULL,
  retire_le timestamptz
);
CREATE INDEX lab_rapports_partages_usager_idx ON lab_rapports_partages (usager_id);
CREATE INDEX lab_rapports_partages_affectation_idx ON lab_rapports_partages (affectation_id);
CREATE UNIQUE INDEX lab_rapports_partages_en_cours_key ON lab_rapports_partages (rapport_id) WHERE retire_le IS NULL;
