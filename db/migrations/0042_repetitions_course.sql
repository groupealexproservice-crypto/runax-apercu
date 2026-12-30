-- 0042 · Répétitions d'une course.
--
-- Une ligne par sortie du journal qu'une personne note comme répétition d'une de ses courses : ce qu'elle y a essayé, ce qu'elle a
-- pris et ce qu'elle en retient. Les mesures restent dans le journal : elles ne sont pas recopiées. Supprimer la course, la sortie
-- ou le compte efface la ligne.

CREATE TABLE repetitions_course (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  objectif_id text NOT NULL REFERENCES objectifs_course (id) ON DELETE CASCADE,
  sortie_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  essais json NOT NULL,
  ravitaillement text NOT NULL CHECK (char_length(ravitaillement) <= 300),
  bilan text NOT NULL CHECK (char_length(bilan) <= 300),
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL
);
CREATE UNIQUE INDEX repetitions_course_sortie_key ON repetitions_course (objectif_id, sortie_id);
CREATE INDEX repetitions_course_usager_idx ON repetitions_course (usager_id);
CREATE INDEX repetitions_course_sortie_idx ON repetitions_course (sortie_id);
