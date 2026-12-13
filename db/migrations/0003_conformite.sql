-- 0003 · Conformité (C1) : âge minimal selon le pays, registre des consentements particuliers, fréquence cardiaque
-- gardée seulement avec un accord exprès.
--
-- - usagers.pays : pays ou région de résidence déclaré à l'inscription (code ISO, CA-QC ou AUTRE) ; null pour les
--   comptes créés avant ce choix.
-- - usagers.age_minimum : âge minimal appliqué à l'inscription (13 à 16 ans, lib/domain/age.ts). Les comptes existants
--   ont confirmé avoir 14 ans ou plus : ils reçoivent 14. Le défaut est retiré ensuite, pour que toute nouvelle
--   inscription fournisse sa valeur.
-- - consentements : une ligne par accord, avec la version du texte lu. Le retrait garde la ligne (preuve de l'accord
--   passé) et met fin à l'accord. Un seul accord actif par personne et par type. L'historique disparaît avec le compte.
-- - sorties.fc_moyenne et fc_max : fréquence cardiaque d'un fichier importé, en battements par minute. Donnée de santé :
--   écrite seulement avec l'accord « sante », effacée au retrait de cet accord (règle tenue par lib/serveur).

ALTER TABLE usagers ADD COLUMN pays text CHECK (pays ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$' OR pays = 'AUTRE');
ALTER TABLE usagers ADD COLUMN age_minimum smallint NOT NULL DEFAULT 14 CHECK (age_minimum BETWEEN 13 AND 16);
ALTER TABLE usagers ALTER COLUMN age_minimum DROP DEFAULT;

CREATE TABLE consentements (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  type_consentement text NOT NULL CHECK (type_consentement IN ('sante', 'avertissement-coaching')),
  version text NOT NULL CHECK (version <> ''),
  accorde_le timestamptz NOT NULL,
  retire_le timestamptz,
  CONSTRAINT consentements_retrait_apres_accord CHECK (retire_le IS NULL OR retire_le >= accorde_le)
);
CREATE INDEX consentements_usager_id_idx ON consentements (usager_id);
-- Un seul accord actif par personne et par type.
CREATE UNIQUE INDEX consentements_actif_unique ON consentements (usager_id, type_consentement) WHERE retire_le IS NULL;

ALTER TABLE sorties ADD COLUMN fc_moyenne smallint CHECK (fc_moyenne BETWEEN 25 AND 250);
ALTER TABLE sorties ADD COLUMN fc_max smallint CHECK (fc_max BETWEEN 25 AND 250);
ALTER TABLE sorties ADD CONSTRAINT sorties_fc_max_au_moins_moyenne
  CHECK (fc_moyenne IS NULL OR fc_max IS NULL OR fc_max >= fc_moyenne);
-- Effacement au retrait de l'accord : seules les sorties qui portent une valeur sont visées.
CREATE INDEX sorties_fc_auteur_idx ON sorties (auteur_id) WHERE fc_moyenne IS NOT NULL OR fc_max IS NOT NULL;
