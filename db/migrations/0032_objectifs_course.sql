-- 0032 · Objectifs : les courses et les buts personnels d'une personne, avec leur priorité et leur résultat.
--
-- - Une table à part : la course visée du laboratoire (lab_courses) reste la seule ligne qu'un coach peut lire, sous les
--   accords du suivi. Un nom, une note ou une priorité ne peuvent pas la suivre par mégarde.
-- - Un résultat est un temps écrit par la personne, ou une sortie de son journal. Le temps de la sortie n'est pas recopié.
--   Supprimer la sortie retire le lien et garde l'objectif ; supprimer le compte efface tout.
-- - Une course a une distance ; un but personnel a un nom.

CREATE TABLE objectifs_course (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  nature text NOT NULL CHECK (nature IN ('course', 'personnel')),
  titre text NOT NULL CHECK (char_length(titre) <= 80),
  date date NOT NULL,
  fuseau text NOT NULL CHECK (char_length(fuseau) <= 64),
  distance_m double precision CHECK (distance_m > 0),
  priorite text NOT NULL CHECK (priorite IN ('A', 'B', 'C')),
  objectif_s integer CHECK (objectif_s > 0),
  terrain text CHECK (terrain IN ('route', 'sentier', 'piste', 'tapis', 'mixte')),
  note text NOT NULL CHECK (char_length(note) <= 1000),
  etat text NOT NULL CHECK (etat IN ('prevu', 'couru', 'abandonne')),
  resultat_s integer CHECK (resultat_s > 0),
  sortie_id text REFERENCES sorties (id) ON DELETE SET NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  CONSTRAINT objectifs_course_sujet_check CHECK (
    CASE nature WHEN 'course' THEN distance_m IS NOT NULL ELSE titre <> '' END
  ),
  CONSTRAINT objectifs_course_conclusion_check CHECK (etat = 'couru' OR (resultat_s IS NULL AND sortie_id IS NULL))
);
CREATE INDEX objectifs_course_usager_idx ON objectifs_course (usager_id);
CREATE INDEX objectifs_course_sortie_idx ON objectifs_course (sortie_id) WHERE sortie_id IS NOT NULL;
