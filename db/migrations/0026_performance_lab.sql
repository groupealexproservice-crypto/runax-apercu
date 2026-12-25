-- 0026 · Performance Lab : mesures, conditions d'une sortie, comparaisons gardées et rapports (docs/performance-lab.md).
--
-- 1. Les valeurs, les notes et les rapports arrivent ici déjà chiffrés par le serveur (lib/serveur/coffre.ts) : la base
--    et ses sauvegardes n'ont que des jetons « c1.… ». Sans la clé du serveur, personne ne les lit.
-- 2. Une mesure ne se modifie pas : la corriger en crée une autre, et l'ancienne garde la date et la raison de son retrait.
-- 3. Un accord de plus, « performance-lab ». Le retirer efface les mesures, et les rapports qui en reprennent.
-- Ajout seulement : aucune donnée existante n'est touchée.

ALTER TABLE consentements DROP CONSTRAINT consentements_type_consentement_check;
ALTER TABLE consentements ADD CONSTRAINT consentements_type_consentement_check
  CHECK (type_consentement IN ('sante', 'avertissement-coaching', 'recuperation', 'performance-lab'));

CREATE TABLE mesures (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  indicateur text NOT NULL CHECK (
    indicateur IN (
      'fc-max',
      'fc-repos',
      'fc-seuil-1',
      'fc-seuil-2',
      'allure-seuil-1',
      'allure-seuil-2',
      'vma',
      'vo2max',
      'economie',
      'sudation',
      'sodium-sueur'
    )
  ),
  -- Décidée par le serveur, d'après l'indicateur et sa source.
  nature text NOT NULL CHECK (nature IN ('mesuree', 'declaree', 'estimee')),
  source text NOT NULL CHECK (
    source IN ('laboratoire', 'test', 'capteur', 'montre', 'saisie', 'calcul', 'journal')
  ),
  mesure_le date NOT NULL,
  -- Valeur, méthode, auteur de la mesure et note, chiffrés ensemble.
  contenu text NOT NULL,
  -- Mesure que celle-ci corrige.
  remplace_id text REFERENCES mesures (id) ON DELETE SET NULL,
  retiree_le timestamptz,
  motif_retrait text CHECK (motif_retrait IN ('corrigee', 'erreur')),
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT mesures_chiffre_check CHECK (
    char_length(contenu) <= 4000 AND contenu ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  ),
  CONSTRAINT mesures_retrait_check CHECK ((retiree_le IS NULL) = (motif_retrait IS NULL))
);
-- Deux envois du même formulaire n'ajoutent qu'une mesure.
CREATE UNIQUE INDEX mesures_en_vigueur_idx ON mesures (usager_id, indicateur, mesure_le, source)
  WHERE retiree_le IS NULL;
CREATE INDEX mesures_usager_idx ON mesures (usager_id);
CREATE INDEX mesures_remplace_idx ON mesures (remplace_id) WHERE remplace_id IS NOT NULL;

-- Température et vent, notés par la personne : ils disent si deux sorties se comparent.
CREATE TABLE conditions_sorties (
  sortie_id text PRIMARY KEY REFERENCES sorties (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  temperature_c integer,
  vent text CHECK (vent IN ('nul', 'modere', 'fort')),
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT conditions_sorties_temperature_check CHECK (temperature_c IS NULL OR temperature_c BETWEEN -40 AND 50),
  CONSTRAINT conditions_sorties_vide_check CHECK (temperature_c IS NOT NULL OR vent IS NOT NULL)
);
CREATE INDEX conditions_sorties_usager_idx ON conditions_sorties (usager_id);

-- Paire de sorties que la personne garde. Les écarts se recalculent à la lecture : une sortie corrigée les change.
CREATE TABLE comparaisons (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  sortie_a_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  sortie_b_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  note text NOT NULL,
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT comparaisons_sorties_key UNIQUE (sortie_a_id, sortie_b_id),
  -- Une paire n'a qu'une écriture, dans quelque ordre que la personne choisisse les sorties.
  CONSTRAINT comparaisons_ordre_check CHECK (sortie_a_id < sortie_b_id COLLATE "C"),
  CONSTRAINT comparaisons_chiffre_check CHECK (
    char_length(note) <= 4000 AND note ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  )
);
CREATE INDEX comparaisons_usager_idx ON comparaisons (usager_id);
CREATE INDEX comparaisons_sortie_b_idx ON comparaisons (sortie_b_id);

-- État du journal et des mesures sur une période, figé le jour où la personne le crée.
CREATE TABLE rapports (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  debut date NOT NULL,
  fin date NOT NULL,
  -- Vrai s'il reprend une mesure : il part alors avec l'accord.
  sante boolean NOT NULL,
  contenu text NOT NULL,
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT rapports_dates_check CHECK (fin >= debut),
  CONSTRAINT rapports_chiffre_check CHECK (
    char_length(contenu) <= 60000 AND contenu ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  )
);
CREATE INDEX rapports_usager_idx ON rapports (usager_id);
