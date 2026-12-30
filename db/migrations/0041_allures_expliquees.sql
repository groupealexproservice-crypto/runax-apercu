-- 0041 · Allures expliquées et réversibles.
--
-- - Une ligne par écart d'allure qu'un coach propose sur un plan : sa raison, la version du plan, la réponse de l'athlète et,
--   s'il est accepté, les allures avant et après de chaque séance changée. Le retour les remet telles qu'elles étaient.
-- - Un seul écart attend par plan. Le plan continue de porter cette proposition, sans sa raison, avec l'identifiant de sa ligne.
-- - Supprimer le plan ou le compte de l'athlète efface ses lignes. Supprimer le compte du coach en retire son nom et sa raison :
--   l'athlète garde ses allures et le retour.
-- - Une ligne par version de l'allure de référence d'une personne : la performance choisie, ce qu'elle est devenue et, pendant un
--   suivi, le coach dont l'accord est attendu. Distance, durée et jour sont copiés : modifier ou effacer la sortie ne change aucune
--   allure en silence. Une seule version est en vigueur, une seule attend.
-- - Une ligne par stratégie de course gardée : son nom, son objectif, le parcours et le temps visé tels que la personne les a
--   écrits, et ses ravitaillements prévus et pris. Les allures se recalculent : elles ne sont pas gardées. Supprimer l'objectif
--   supprime ses stratégies.
-- - Comme sur les plans, `affectation_id` nomme le suivi sans référence : un suivi effacé ne doit pas effacer l'historique.

CREATE TABLE ajustements_allure (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  plan_id text NOT NULL REFERENCES plans_enregistres (id) ON DELETE CASCADE,
  affectation_id text NOT NULL,
  coach_id text REFERENCES usagers (id) ON DELETE SET NULL,
  statut text NOT NULL CHECK (statut IN ('proposee', 'acceptee', 'refusee', 'remplacee', 'perimee')),
  delta_sec_km double precision NOT NULL CHECK (delta_sec_km <> 0 AND abs(delta_sec_km) <= 60),
  raison text CHECK (char_length(raison) BETWEEN 1 AND 300),
  version_avant integer NOT NULL,
  version_apres integer,
  seances json NOT NULL,
  proposee_le timestamptz NOT NULL,
  decidee_le timestamptz,
  annulee_le timestamptz,
  version_retour integer,
  CONSTRAINT ajustements_allure_auteur_check CHECK (raison IS NOT NULL OR coach_id IS NULL),
  CONSTRAINT ajustements_allure_versions_check CHECK (
    version_avant > 0 AND version_apres > version_avant AND version_retour > version_apres
  ),
  CONSTRAINT ajustements_allure_decision_check CHECK (
    (statut = 'proposee') = (decidee_le IS NULL) AND (statut = 'acceptee') = (version_apres IS NOT NULL)
  ),
  CONSTRAINT ajustements_allure_retour_check CHECK (
    (annulee_le IS NULL) = (version_retour IS NULL) AND (annulee_le IS NULL OR statut = 'acceptee')
  )
);
CREATE INDEX ajustements_allure_usager_idx ON ajustements_allure (usager_id);
CREATE INDEX ajustements_allure_plan_idx ON ajustements_allure (plan_id);
CREATE INDEX ajustements_allure_affectation_idx ON ajustements_allure (affectation_id);
CREATE INDEX ajustements_allure_coach_idx ON ajustements_allure (coach_id) WHERE coach_id IS NOT NULL;
CREATE UNIQUE INDEX ajustements_allure_en_attente_key ON ajustements_allure (plan_id) WHERE statut = 'proposee';

CREATE TABLE references_allure (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  statut text NOT NULL CHECK (statut IN ('a-valider', 'en-vigueur', 'remplacee', 'refusee')),
  origine text NOT NULL CHECK (origine IN ('journal', 'retour')),
  distance_m double precision NOT NULL CHECK (distance_m >= 1000),
  duree_s double precision NOT NULL CHECK (duree_s > 0),
  realisee_le date NOT NULL,
  sortie_id text REFERENCES sorties (id) ON DELETE SET NULL,
  affectation_id text,
  coach_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cree_le timestamptz NOT NULL,
  decidee_le timestamptz,
  CONSTRAINT references_allure_decision_check CHECK ((statut = 'a-valider') = (decidee_le IS NULL))
);
CREATE UNIQUE INDEX references_allure_version_key ON references_allure (usager_id, version);
CREATE UNIQUE INDEX references_allure_en_vigueur_key ON references_allure (usager_id) WHERE statut = 'en-vigueur';
CREATE UNIQUE INDEX references_allure_a_valider_key ON references_allure (usager_id) WHERE statut = 'a-valider';
CREATE INDEX references_allure_sortie_idx ON references_allure (sortie_id) WHERE sortie_id IS NOT NULL;
CREATE INDEX references_allure_coach_idx ON references_allure (coach_id) WHERE coach_id IS NOT NULL;

CREATE TABLE strategies_course (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  objectif_id text NOT NULL REFERENCES objectifs_course (id) ON DELETE CASCADE,
  nom text NOT NULL CHECK (nom <> '' AND char_length(nom) <= 80),
  distance_m double precision NOT NULL CHECK (distance_m > 0),
  temps_s integer NOT NULL CHECK (temps_s > 0),
  terrain text NOT NULL CHECK (terrain IN ('route', 'montagne')),
  troncons json NOT NULL,
  ravitaillements json NOT NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL
);
CREATE INDEX strategies_course_usager_idx ON strategies_course (usager_id);
CREATE INDEX strategies_course_objectif_idx ON strategies_course (objectif_id);
