-- 0021 · Socle des sorties et challenges collectifs de l'équipe (docs/challenges.md).
--
-- 1. Une sortie garde l'instant de son départ (UTC) et le fuseau du lieu quand la source les donne, l'activité, le
--    terrain, et l'identifiant que lui donne un connecteur. Les sorties déjà en base viennent d'un journal de course :
--    elles deviennent des sorties de course, sans heure ni terrain.
-- 2. Challenges collectifs : règlement versionné, semaines, inscriptions, registre des contributions, compteur recalculé
--    depuis ce registre, listes figées des semaines closes.
-- Ajout seulement : aucune donnée existante n'est modifiée ni retirée.

ALTER TABLE sorties
  ADD COLUMN debut_le timestamptz,
  ADD COLUMN fuseau text,
  ADD COLUMN sport text NOT NULL DEFAULT 'course',
  ADD COLUMN terrain text,
  ADD COLUMN source_externe text,
  ADD COLUMN identifiant_externe text,
  ADD COLUMN distincte boolean NOT NULL DEFAULT false;
-- Les valeurs par défaut restent : pendant une mise à jour, une instance d'avant écrit encore des sorties sans ces champs.

ALTER TABLE sorties ADD CONSTRAINT sorties_fuseau_check CHECK (
  fuseau IS NULL OR (debut_le IS NOT NULL AND char_length(fuseau) BETWEEN 1 AND 64)
);
ALTER TABLE sorties ADD CONSTRAINT sorties_sport_check CHECK (sport IN ('course', 'marche', 'autre'));
ALTER TABLE sorties ADD CONSTRAINT sorties_terrain_check CHECK (
  terrain IS NULL OR terrain IN ('route', 'sentier', 'piste', 'tapis', 'mixte')
);
ALTER TABLE sorties ADD CONSTRAINT sorties_source_externe_check CHECK (
  (source_externe IS NULL) = (identifiant_externe IS NULL)
  AND (source_externe IS NULL OR char_length(source_externe) BETWEEN 1 AND 40)
  AND (identifiant_externe IS NULL OR char_length(identifiant_externe) BETWEEN 1 AND 200)
);
ALTER TABLE sorties DROP CONSTRAINT sorties_origine_check;
ALTER TABLE sorties ADD CONSTRAINT sorties_origine_check CHECK (
  origine IN ('saisie', 'fichier', 'direct', 'connecteur', 'strava')
);

-- Une activité d'un connecteur n'existe qu'une fois par personne, même si le même envoi arrive plusieurs fois.
CREATE UNIQUE INDEX sorties_source_externe_idx
  ON sorties (auteur_id, source_externe, identifiant_externe)
  WHERE source_externe IS NOT NULL;

CREATE TABLE campagnes (
  id text PRIMARY KEY,
  slug text NOT NULL,
  statut text NOT NULL CHECK (statut IN ('brouillon', 'publiee', 'archivee')),
  demonstration boolean NOT NULL,
  titre_fr text NOT NULL CHECK (char_length(titre_fr) <= 80),
  titre_en text NOT NULL CHECK (char_length(titre_en) <= 80),
  accroche_fr text NOT NULL CHECK (char_length(accroche_fr) <= 200),
  accroche_en text NOT NULL CHECK (char_length(accroche_en) <= 200),
  description_fr text NOT NULL CHECK (char_length(description_fr) <= 2000),
  description_en text NOT NULL CHECK (char_length(description_en) <= 2000),
  debut date NOT NULL,
  fin date NOT NULL,
  fuseau text NOT NULL CHECK (char_length(fuseau) BETWEEN 1 AND 64),
  objectif_m bigint CHECK (objectif_m IS NULL OR objectif_m > 0),
  cree_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  publiee_le timestamptz,
  archivee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT campagnes_slug_key UNIQUE (slug),
  CONSTRAINT campagnes_slug_check CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 60
  ),
  CONSTRAINT campagnes_dates_check CHECK (fin >= debut),
  CONSTRAINT campagnes_publication_check CHECK ((statut = 'brouillon') = (publiee_le IS NULL)),
  CONSTRAINT campagnes_archivage_check CHECK ((statut = 'archivee') = (archivee_le IS NOT NULL))
);

CREATE TABLE campagne_regles (
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  effet_le date NOT NULL,
  -- Paramètres appliqués par le calcul (lib/domain/campagnes.ts, ReglesCampagne).
  contenu json NOT NULL,
  resume_fr text NOT NULL CHECK (char_length(resume_fr) <= 500),
  resume_en text NOT NULL CHECK (char_length(resume_en) <= 500),
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (campagne_id, version)
);

CREATE TABLE campagne_periodes (
  id text PRIMARY KEY,
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  numero integer NOT NULL CHECK (numero >= 1),
  debut date NOT NULL,
  fin date NOT NULL,
  etat text NOT NULL CHECK (etat IN ('ouverte', 'close')),
  close_le timestamptz,
  -- Totaux figés à la clôture : des sommes, sans personne.
  metres bigint CHECK (metres IS NULL OR metres >= 0),
  activites integer CHECK (activites IS NULL OR activites >= 0),
  participants integer CHECK (participants IS NULL OR participants >= 0),
  admissibles integer CHECK (admissibles IS NULL OR admissibles >= 0),
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  UNIQUE (campagne_id, numero),
  CONSTRAINT campagne_periodes_dates_check CHECK (fin >= debut),
  CONSTRAINT campagne_periodes_cloture_check CHECK (
    (etat = 'close') = (close_le IS NOT NULL)
    AND (etat = 'close') = (metres IS NOT NULL)
    AND (etat = 'close') = (activites IS NOT NULL)
    AND (etat = 'close') = (participants IS NOT NULL)
    AND (etat = 'close') = (admissibles IS NOT NULL)
  )
);

CREATE TABLE campagne_inscriptions (
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  inscrit_le timestamptz NOT NULL,
  statut text NOT NULL CHECK (statut IN ('active', 'quittee')),
  quittee_le timestamptz,
  version_regles integer NOT NULL CHECK (version_regles >= 1),
  langue text NOT NULL CHECK (langue IN ('fr', 'en')),
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  -- Une personne ne s'inscrit qu'une fois : un second envoi retrouve la même ligne.
  PRIMARY KEY (campagne_id, usager_id),
  CONSTRAINT campagne_inscriptions_depart_check CHECK ((statut = 'quittee') = (quittee_le IS NOT NULL))
);
CREATE INDEX campagne_inscriptions_usager_idx ON campagne_inscriptions (usager_id);

CREATE TABLE campagne_contributions (
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  sortie_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  periode_id text REFERENCES campagne_periodes (id) ON DELETE CASCADE,
  statut text NOT NULL CHECK (statut IN ('comptee', 'exclue')),
  raison text,
  metres integer NOT NULL,
  version_regles integer NOT NULL CHECK (version_regles >= 1),
  revision integer NOT NULL CHECK (revision >= 1),
  calculee_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  -- Une sortie ne compte qu'une fois par challenge.
  PRIMARY KEY (campagne_id, sortie_id),
  CONSTRAINT campagne_contributions_raison_check CHECK (
    raison IS NULL OR raison IN ('hors-periode', 'avant-inscription', 'sport', 'terrain', 'saisie-manuelle', 'distance',
      'a-verifier', 'doublon', 'plafond', 'semaine-close', 'masquee', 'origine')
  ),
  CONSTRAINT campagne_contributions_metres_check CHECK (
    CASE WHEN statut = 'comptee' THEN metres > 0 AND raison IS NULL AND periode_id IS NOT NULL
         ELSE metres = 0 AND raison IS NOT NULL END
  )
);
CREATE INDEX campagne_contributions_total_idx
  ON campagne_contributions (campagne_id, periode_id) INCLUDE (metres, usager_id) WHERE statut = 'comptee';
CREATE INDEX campagne_contributions_sortie_idx ON campagne_contributions (sortie_id);
CREATE INDEX campagne_contributions_usager_idx ON campagne_contributions (usager_id);
CREATE INDEX campagne_contributions_periode_idx ON campagne_contributions (periode_id);

CREATE TABLE campagne_compteurs (
  campagne_id text PRIMARY KEY REFERENCES campagnes (id) ON DELETE CASCADE,
  metres bigint NOT NULL CHECK (metres >= 0),
  activites integer NOT NULL CHECK (activites >= 0),
  participants integer NOT NULL CHECK (participants >= 0),
  calcule_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);

CREATE TABLE campagne_admissibilites (
  periode_id text NOT NULL REFERENCES campagne_periodes (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  admissible boolean NOT NULL,
  raison text,
  version_regles integer NOT NULL CHECK (version_regles >= 1),
  figee_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (periode_id, usager_id),
  CONSTRAINT campagne_admissibilites_raison_check CHECK (admissible = (raison IS NULL))
);
CREATE INDEX campagne_admissibilites_usager_idx ON campagne_admissibilites (usager_id);

-- Journal de l'équipe : ce qui touche un challenge collectif.
ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_action_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_action_check CHECK (
  action IN (
    'contenu.masquer',
    'contenu.retablir',
    'signalement.classer',
    'compte.supprimer',
    'coach.accorder',
    'coach.retirer',
    'affectation.proposer',
    'affectation.terminer',
    'decision.contester',
    'contestation.accepter',
    'contestation.rejeter',
    'avis.envoyer',
    'profil.moderer',
    'trace.lire',
    'fil.lire',
    'fil.ecrire',
    'campagne.publier',
    'campagne.regler',
    'campagne.archiver',
    'campagne.clore'
  )
);
ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_cible_type_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_cible_type_check CHECK (
  cible_type IN (
    'sortie',
    'commentaire',
    'membre',
    'compte',
    'affectation',
    'decision',
    'avis',
    'club',
    'challenge',
    'evenement',
    'fil',
    'campagne'
  )
);
