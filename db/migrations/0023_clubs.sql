-- 0023 · Clubs : adresse, accès, rôles, invitations, sorties à heure dite, publications et avis (docs/clubs.md).
--
-- 1. Un club a une adresse lisible (/clubs/<adresse>), un accès (public, membres du site, privé), un réglage de publication
--    et un fuseau. Les clubs existants restent visibles des seuls membres du site, comme avant ; leur adresse est neutre.
-- 2. Rôle « animateur ». Un membre peut couper les avis d'un club.
-- 3. Une sortie de club est un événement réservé à ses membres, avec une heure ; chacun répond oui, peut-être ou non. La
--    présence réelle n'est jamais relevée.
-- 4. Invitations à durée et à places limitées (empreinte du lien, jamais le lien), personnes retirées d'un club,
--    publications, avis et leurs réglages.
-- 5. Une publication se signale, se masque et se conteste comme un club.
-- Ajout seulement : aucune donnée existante n'est retirée.

ALTER TABLE clubs
  ADD COLUMN slug text,
  ADD COLUMN acces text NOT NULL DEFAULT 'membres',
  ADD COLUMN publication text NOT NULL DEFAULT 'equipe',
  ADD COLUMN fuseau text NOT NULL DEFAULT 'America/Montreal';
UPDATE clubs SET slug = 'club-' || left(encode(sha256(convert_to(id, 'UTF8')), 'hex'), 10);
ALTER TABLE clubs ALTER COLUMN slug SET NOT NULL;
ALTER TABLE clubs
  ADD CONSTRAINT clubs_slug_key UNIQUE (slug),
  ADD CONSTRAINT clubs_slug_check CHECK (
    char_length(slug) BETWEEN 3 AND 60 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  ADD CONSTRAINT clubs_acces_check CHECK (acces IN ('public', 'membres', 'prive')),
  ADD CONSTRAINT clubs_publication_check CHECK (publication IN ('equipe', 'membres')),
  ADD CONSTRAINT clubs_fuseau_check CHECK (char_length(fuseau) <= 64);

ALTER TABLE club_membres DROP CONSTRAINT club_membres_role_check;
ALTER TABLE club_membres
  ADD COLUMN avis boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT club_membres_role_check CHECK (role IN ('admin', 'animateur', 'membre'));

ALTER TABLE evenements_sportifs
  ADD COLUMN club_id text REFERENCES clubs (id) ON DELETE CASCADE,
  ADD COLUMN heure text,
  ADD COLUMN fuseau text NOT NULL DEFAULT 'America/Montreal',
  ADD COLUMN annule_le timestamptz,
  -- Instant où les rappels de la veille sont partis : une fois par date et heure.
  ADD COLUMN rappele_le timestamptz;
ALTER TABLE evenements_sportifs
  ADD CONSTRAINT evenements_sportifs_heure_check CHECK (heure IS NULL OR heure ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ADD CONSTRAINT evenements_sportifs_club_check CHECK (club_id IS NULL OR heure IS NOT NULL),
  ADD CONSTRAINT evenements_sportifs_fuseau_check CHECK (char_length(fuseau) <= 64);
CREATE INDEX evenements_sportifs_club_idx ON evenements_sportifs (club_id, debut_le) WHERE club_id IS NOT NULL;
CREATE INDEX evenements_sportifs_rappel_idx ON evenements_sportifs (debut_le)
  WHERE club_id IS NOT NULL AND rappele_le IS NULL AND annule_le IS NULL;

ALTER TABLE evenement_participants
  ADD COLUMN reponse text NOT NULL DEFAULT 'oui',
  ADD CONSTRAINT evenement_participants_reponse_check CHECK (reponse IN ('oui', 'peut-etre', 'non'));

CREATE TABLE club_invitations (
  id text PRIMARY KEY,
  club_id text NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
  -- L'invitation part avec le compte, le départ ou le rôle de la personne qui l'a créée.
  cree_par_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  empreinte text NOT NULL,
  cree_le timestamptz NOT NULL,
  expire_le timestamptz NOT NULL,
  places integer NOT NULL,
  utilisees integer NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT club_invitations_empreinte_key UNIQUE (empreinte),
  CONSTRAINT club_invitations_empreinte_check CHECK (empreinte ~ '^[0-9a-f]{64}$'),
  CONSTRAINT club_invitations_echeance_check CHECK (
    expire_le > cree_le AND expire_le <= cree_le + interval '720 hours'
  ),
  CONSTRAINT club_invitations_places_check CHECK (places BETWEEN 1 AND 100 AND utilisees BETWEEN 0 AND places)
);
CREATE INDEX club_invitations_club_idx ON club_invitations (club_id);
CREATE INDEX club_invitations_expire_idx ON club_invitations (expire_le);

CREATE TABLE club_exclusions (
  club_id text NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  exclu_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (club_id, usager_id)
);
CREATE INDEX club_exclusions_usager_idx ON club_exclusions (usager_id);

CREATE TABLE club_publications (
  id text PRIMARY KEY,
  club_id text NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  texte text NOT NULL,
  cree_le timestamptz NOT NULL,
  masque boolean NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT club_publications_texte_check CHECK (char_length(texte) <= 1000),
  CONSTRAINT club_publications_vide_check CHECK (char_length(texte) > 0)
);
CREATE INDEX club_publications_club_idx ON club_publications (club_id, ordre);
CREATE INDEX club_publications_auteur_idx ON club_publications (auteur_id);

CREATE TABLE avis (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN (
      'sortie-nouvelle',
      'sortie-modifiee',
      'sortie-annulee',
      'sortie-rappel',
      'publication',
      'club-role',
      'club-retrait'
    )
  ),
  club_id text NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
  evenement_id text REFERENCES evenements_sportifs (id) ON DELETE CASCADE,
  -- Ce que dit l'avis, sans texte : deux avis non lus ne disent jamais la même chose.
  cle text NOT NULL CHECK (char_length(cle) <= 200),
  cree_le timestamptz NOT NULL,
  lu_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT avis_sortie_check CHECK ((type LIKE 'sortie-%') = (evenement_id IS NOT NULL))
);
CREATE UNIQUE INDEX avis_non_lu_idx ON avis (usager_id, cle) WHERE lu_le IS NULL;
CREATE INDEX avis_usager_idx ON avis (usager_id, ordre);
CREATE INDEX avis_cree_idx ON avis (cree_le);
CREATE INDEX avis_club_idx ON avis (club_id);
CREATE INDEX avis_evenement_idx ON avis (evenement_id) WHERE evenement_id IS NOT NULL;

CREATE TABLE preferences_avis (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  nouvelles_sorties boolean NOT NULL,
  changements boolean NOT NULL,
  rappels boolean NOT NULL,
  publications boolean NOT NULL,
  -- Courriel en plus de l'avis, sur demande seulement.
  courriel boolean NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);

-- Courriel sans détail : « du nouveau dans vos clubs ».
ALTER TABLE courriels DROP CONSTRAINT courriels_modele_check;
ALTER TABLE courriels ADD CONSTRAINT courriels_modele_check CHECK (
  modele IN (
    'verification',
    'reinitialisation',
    'mot-de-passe-modifie',
    'moderation',
    'changement-adresse',
    'adresse-modifiee',
    'adresse-retablie',
    'avis-incident',
    'avis-club'
  )
);

ALTER TABLE signalements DROP CONSTRAINT signalements_cible_type_check;
ALTER TABLE signalements ADD CONSTRAINT signalements_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'club', 'challenge', 'evenement', 'publication'));
ALTER TABLE decisions_moderation DROP CONSTRAINT decisions_moderation_cible_type_check;
ALTER TABLE decisions_moderation ADD CONSTRAINT decisions_moderation_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'club', 'challenge', 'evenement', 'publication'));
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
    'publication',
    'fil',
    'campagne',
    'reception'
  )
);
