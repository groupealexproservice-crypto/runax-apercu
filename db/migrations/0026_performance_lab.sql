-- 0026 · Performance Lab : profil évolutif, mesures horodatées, prévus, Race Lab, tests, sélection et avis.
-- Ajout seulement. Le journal des sorties reste la seule source des séances. Aucun fournisseur n'est branché.
-- Le brouillon 0019 n'est pas rejoué.

CREATE TABLE lab_profils (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  discipline text CHECK (discipline IS NULL OR char_length(discipline) <= 40),
  objectif text CHECK (objectif IS NULL OR char_length(objectif) <= 80),
  enregistre_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);

CREATE TABLE lab_mesures (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (char_length(type) <= 40),
  valeur double precision NOT NULL,
  unite text NOT NULL CHECK (char_length(unite) <= 16),
  provenance text NOT NULL CHECK (provenance IN ('mesuree', 'declaree', 'estimee')),
  mesure_le timestamptz NOT NULL,
  corrigee_le timestamptz,
  supprimee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT lab_mesures_correction_check CHECK (corrigee_le IS NULL OR corrigee_le >= mesure_le)
);
CREATE INDEX lab_mesures_usager_mesure_idx ON lab_mesures (usager_id, mesure_le);

CREATE TABLE lab_prevus (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  date date NOT NULL,
  duree_s integer NOT NULL CHECK (duree_s > 0),
  distance_m double precision CHECK (distance_m IS NULL OR distance_m > 0),
  ordre bigint GENERATED ALWAYS AS IDENTITY
);
CREATE INDEX lab_prevus_usager_date_idx ON lab_prevus (usager_id, date);

CREATE TABLE lab_courses (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  date date NOT NULL,
  distance_m double precision NOT NULL CHECK (distance_m > 0),
  objectif_s integer CHECK (objectif_s IS NULL OR objectif_s > 0),
  resultat_s integer CHECK (resultat_s IS NULL OR resultat_s > 0),
  passages json,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);

CREATE TABLE lab_tests (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  protocole text NOT NULL CHECK (char_length(protocole) <= 40),
  contexte text NOT NULL CHECK (char_length(contexte) <= 500),
  date date NOT NULL,
  distance_m double precision NOT NULL CHECK (distance_m > 0),
  duree_s integer NOT NULL CHECK (duree_s > 0),
  valide_humain boolean NOT NULL,
  saisi_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);
CREATE INDEX lab_tests_usager_date_idx ON lab_tests (usager_id, date);

CREATE TABLE lab_selection (
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  sortie_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (usager_id, sortie_id)
);

CREATE TABLE lab_avis (
  id text PRIMARY KEY,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  coach_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  texte text NOT NULL CHECK (char_length(texte) <= 2000 AND char_length(texte) >= 1),
  date date NOT NULL,
  statut text NOT NULL CHECK (statut IN ('brouillon', 'publie')),
  cree_le timestamptz NOT NULL,
  publie_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT lab_avis_publication_check CHECK ((statut = 'publie') = (publie_le IS NOT NULL))
);
CREATE INDEX lab_avis_athlete_statut_idx ON lab_avis (athlete_id, statut, date);
