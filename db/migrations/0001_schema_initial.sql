-- 0001 · Schéma initial de RUNAX sur PostgreSQL (décision D4 : PostgreSQL géré, hébergé à Montréal).
--
-- Une table par ensemble du fichier JSON historique (lib/serveur/modele.ts). Conventions :
-- - les identifiants restent du texte : les données existantes et les tests utilisent des identifiants qui ne sont
--   pas tous des UUID ;
-- - chaque table a une colonne « ordre » : les listes reviennent dans l'ordre d'insertion, comme dans le fichier ;
-- - les horodatages sont en timestamptz ; la date d'une sortie est une date calendaire ;
-- - les liens vers un compte sont supprimés avec lui (ON DELETE CASCADE), sauf la trace d'équipe et les champs qui
--   nomment un membre de l'équipe (accorde_par_id, proposee_par_id) : ils restent après la suppression ;
-- - les contraintes d'unicité portent les noms que l'adaptateur JSON reprend (lib/serveur/depots/json.ts).
-- Aucun schéma n'est nommé : la migration s'applique au schéma courant (search_path).

CREATE TABLE usagers (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  pseudo text NOT NULL,
  pseudo_normalise text NOT NULL,
  courriel text NOT NULL,
  mot_de_passe text NOT NULL,
  profil_public boolean NOT NULL,
  biographie text NOT NULL,
  cree_le timestamptz NOT NULL,
  politique_version text NOT NULL,
  consentement_le timestamptz NOT NULL,
  CONSTRAINT usagers_courriel_key UNIQUE (courriel),
  CONSTRAINT usagers_pseudo_normalise_key UNIQUE (pseudo_normalise)
);

CREATE TABLE sessions (
  empreinte text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  expire_le timestamptz NOT NULL
);
CREATE INDEX sessions_usager_id_idx ON sessions (usager_id);
CREATE INDEX sessions_expire_le_idx ON sessions (expire_le);

CREATE TABLE sorties (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  date_sortie date NOT NULL,
  type_sortie text NOT NULL,
  titre text NOT NULL,
  distance_m double precision NOT NULL,
  duree_s double precision NOT NULL,
  denivele_m double precision,
  notes text NOT NULL,
  origine text NOT NULL CHECK (origine IN ('saisie', 'fichier', 'strava')),
  partage text NOT NULL CHECK (partage IN ('prive', 'membres')),
  partage_le timestamptz,
  masquee boolean NOT NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL
);
CREATE INDEX sorties_auteur_id_idx ON sorties (auteur_id, ordre);
CREATE INDEX sorties_partagees_idx ON sorties (ordre) WHERE partage = 'membres' AND NOT masquee;

CREATE TABLE commentaires (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  sortie_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  texte text NOT NULL,
  cree_le timestamptz NOT NULL,
  masque boolean NOT NULL
);
CREATE INDEX commentaires_sortie_id_idx ON commentaires (sortie_id, ordre);
CREATE INDEX commentaires_auteur_id_idx ON commentaires (auteur_id);

CREATE TABLE bravos (
  sortie_id text NOT NULL REFERENCES sorties (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (sortie_id, usager_id)
);
CREATE INDEX bravos_usager_id_idx ON bravos (usager_id);

CREATE TABLE blocages (
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cible_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  cree_le timestamptz NOT NULL,
  PRIMARY KEY (auteur_id, cible_id)
);
CREATE INDEX blocages_cible_id_idx ON blocages (cible_id);

-- La cible d'un signalement n'a pas de clé étrangère : elle peut disparaître (cible_supprimee) sans que le
-- signalement disparaisse.
CREATE TABLE signalements (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  signale_par_id text REFERENCES usagers (id) ON DELETE CASCADE,
  cible_type text NOT NULL CHECK (cible_type IN ('sortie', 'commentaire', 'membre')),
  cible_id text NOT NULL,
  sortie_id text,
  motif text NOT NULL,
  precision_saisie text NOT NULL,
  cree_le timestamptz NOT NULL,
  statut text NOT NULL CHECK (statut IN ('ouvert', 'traite', 'classe')),
  cible_supprimee boolean NOT NULL
);
-- Une personne n'a qu'un signalement ouvert par contenu.
CREATE UNIQUE INDEX signalements_un_ouvert_par_auteur_et_cible
  ON signalements (signale_par_id, cible_type, cible_id)
  WHERE statut = 'ouvert';
CREATE INDEX signalements_cible_idx ON signalements (cible_type, cible_id);
CREATE INDEX signalements_sortie_ouverte_idx ON signalements (sortie_id) WHERE statut = 'ouvert';

-- Trace d'équipe : aucun texte saisi, aucune clé étrangère vers les comptes (la trace reste après une suppression).
CREATE TABLE evenements_audit (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  cree_le timestamptz NOT NULL,
  action text NOT NULL CHECK (
    action IN (
      'contenu.masquer',
      'contenu.retablir',
      'signalement.classer',
      'compte.supprimer',
      'coach.accorder',
      'coach.retirer',
      'affectation.proposer',
      'affectation.terminer'
    )
  ),
  acteur_id text NOT NULL,
  acteur_role text NOT NULL CHECK (acteur_role IN ('administrateur', 'membre')),
  cible_type text NOT NULL CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'compte', 'affectation')),
  cible_id text NOT NULL,
  signalement_id text
);
CREATE INDEX evenements_audit_recents_idx ON evenements_audit (cree_le DESC, ordre DESC);

-- Le plan est gardé en json (et non jsonb) : le texte est conservé tel quel, ordre des clés compris, comme dans le
-- fichier et dans l'export de la personne.
CREATE TABLE plans_enregistres (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  titre text NOT NULL,
  plan json NOT NULL
);
CREATE INDEX plans_enregistres_usager_id_idx ON plans_enregistres (usager_id, ordre);

CREATE TABLE coachs (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  accorde_le timestamptz NOT NULL,
  accorde_par_id text NOT NULL
);

CREATE TABLE affectations (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  coach_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  statut text NOT NULL CHECK (statut IN ('proposee', 'active', 'refusee', 'terminee')),
  proposee_le timestamptz NOT NULL,
  proposee_par_id text NOT NULL,
  repondue_le timestamptz,
  terminee_le timestamptz,
  CONSTRAINT affectations_deux_comptes CHECK (coach_id <> athlete_id)
);
-- Une athlète n'a qu'une affectation ouverte (proposée ou active) à la fois.
CREATE UNIQUE INDEX affectations_une_ouverte_par_athlete
  ON affectations (athlete_id)
  WHERE statut IN ('proposee', 'active');
CREATE INDEX affectations_coach_id_idx ON affectations (coach_id, ordre);
CREATE INDEX affectations_athlete_id_idx ON affectations (athlete_id, ordre);

CREATE TABLE programmes (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  coach_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  titre text NOT NULL,
  contenu text NOT NULL,
  statut text NOT NULL CHECK (statut IN ('brouillon', 'publie', 'archive')),
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  publie_le timestamptz
);
CREATE INDEX programmes_paire_idx ON programmes (coach_id, athlete_id, ordre);
CREATE INDEX programmes_athlete_id_idx ON programmes (athlete_id, ordre);
