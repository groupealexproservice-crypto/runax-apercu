-- 0034 · Organisations (docs/organisations.md). L'espace reste fermé tant que RUNAX_ORGANISATIONS n'est pas « true ».
--
-- 1. Une organisation ne garde d'une personne que son compte, son rôle et sa date d'arrivée. Suspendue par une reprise après
--    sauvegarde, cette appartenance n'ouvre plus rien : la personne revient en acceptant une nouvelle invitation.
-- 2. Une invitation est au nom d'un compte : aucun lien, donc rien à transmettre. Une seule par personne et par organisation.
-- 3. Le journal ne porte aucun texte saisi. Un compte supprimé y laisse le geste, sans nom.
-- 4. Le journal de l'équipe reçoit la création, la désignation d'une administration, la fermeture et la réouverture.
-- Ajout seulement : aucune donnée existante n'est touchée.

CREATE TABLE organisations (
  id text PRIMARY KEY,
  nom text NOT NULL CHECK (char_length(nom) <= 80),
  cree_le timestamptz NOT NULL,
  -- Vide tant que l'organisation est ouverte.
  fermee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT organisations_nom_court_check CHECK (char_length(nom) >= 2)
);

CREATE TABLE organisation_membres (
  organisation_id text NOT NULL REFERENCES organisations (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('administration', 'gestion', 'membre')),
  rejoint_le timestamptz NOT NULL,
  suspendu_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (organisation_id, usager_id)
);
CREATE INDEX organisation_membres_usager_idx ON organisation_membres (usager_id);

CREATE TABLE organisation_invitations (
  organisation_id text NOT NULL REFERENCES organisations (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('administration', 'gestion', 'membre')),
  cree_le timestamptz NOT NULL,
  expire_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (organisation_id, usager_id),
  CONSTRAINT organisation_invitations_echeance_check CHECK (
    expire_le >= cree_le AND expire_le <= cree_le + interval '336 hours'
  )
);
CREATE INDEX organisation_invitations_usager_idx ON organisation_invitations (usager_id);

CREATE TABLE organisation_gestes (
  id text PRIMARY KEY,
  organisation_id text NOT NULL REFERENCES organisations (id) ON DELETE CASCADE,
  geste text NOT NULL CHECK (
    geste IN ('invitation', 'invitation-retiree', 'arrivee', 'role', 'depart', 'retrait', 'nom')
  ),
  acteur_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cible_id text REFERENCES usagers (id) ON DELETE SET NULL,
  role text CHECK (role IN ('administration', 'gestion', 'membre')),
  cree_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);
CREATE INDEX organisation_gestes_organisation_idx ON organisation_gestes (organisation_id);
CREATE INDEX organisation_gestes_acteur_idx ON organisation_gestes (acteur_id);
CREATE INDEX organisation_gestes_cible_idx ON organisation_gestes (cible_id);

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
    'campagne.clore',
    'reception.relancer',
    'reception.abandonner',
    'marque.signer',
    'marque.terminer',
    'marque.ouvrir-acces',
    'marque.fermer-acces',
    'partenariat.approuver',
    'partenariat.retirer',
    'concours.valider',
    'concours.ouvrir',
    'tirage.simuler',
    'tirage.tirer',
    'gagnant.suivre',
    'demande.supprimer',
    'stage.relire',
    'stage.publier',
    'stage.fermer',
    'stage.rouvrir',
    'stage.archiver',
    'stage.lire-demandes',
    'organisation.creer',
    'organisation.designer',
    'organisation.fermer',
    'organisation.rouvrir'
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
    'publication',
    'fil',
    'campagne',
    'reception',
    'marque',
    'partenariat',
    'tirage',
    'demande',
    'stage',
    'organisation'
  )
);
