-- 0022 · Connecteurs : une montre ou une application envoie les activités d'une personne (docs/connecteurs.md).
--
-- 1. Une sortie venue d'un connecteur garde l'instant du dernier changement appliqué, et si la personne en a corrigé les
--    chiffres : une mise à jour plus ancienne, ou qui effacerait sa correction, ne change rien.
-- 2. Connexions (qui a autorisé quel fournisseur), messages reçus (une ligne par événement, essais, raison), et
--    activités à ne pas remettre au journal (supprimées par la personne ou par la source).
-- Aucun fournisseur réel n'est branché : « essai » est un connecteur de test. Ajout seulement : aucune donnée existante
-- n'est modifiée ni retirée.

ALTER TABLE sorties
  ADD COLUMN version_source timestamptz,
  ADD COLUMN chiffres_corriges boolean NOT NULL DEFAULT false;
ALTER TABLE sorties ADD CONSTRAINT sorties_version_source_check CHECK (
  version_source IS NULL OR source_externe IS NOT NULL
);

CREATE TABLE connexions (
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  fournisseur text NOT NULL CHECK (fournisseur IN ('essai')),
  compte_externe text NOT NULL CHECK (char_length(compte_externe) <= 200),
  statut text NOT NULL CHECK (statut IN ('active', 'retiree')),
  ouverte_le timestamptz NOT NULL,
  retiree_le timestamptz,
  retiree_par text CHECK (retiree_par IS NULL OR retiree_par IN ('personne', 'source')),
  dernier_message_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (usager_id, fournisseur),
  CONSTRAINT connexions_retrait_check CHECK (
    (statut = 'retiree') = (retiree_le IS NOT NULL) AND (statut = 'retiree') = (retiree_par IS NOT NULL)
  )
);
-- Un compte chez un fournisseur n'est relié qu'à une personne à la fois.
CREATE UNIQUE INDEX connexions_compte_idx ON connexions (fournisseur, compte_externe) WHERE statut = 'active';

CREATE TABLE receptions (
  id text PRIMARY KEY,
  fournisseur text NOT NULL CHECK (fournisseur IN ('essai')),
  evenement_id text NOT NULL CHECK (char_length(evenement_id) <= 200),
  -- Null quand le compte n'est relié à personne : le message est alors laissé de côté, sans son contenu.
  usager_id text REFERENCES usagers (id) ON DELETE CASCADE,
  geste text NOT NULL CHECK (geste IN ('activite', 'suppression', 'retrait')),
  emis_le timestamptz NOT NULL,
  -- Effacé dès que le message est traité.
  contenu json,
  statut text NOT NULL CHECK (statut IN ('attente', 'appliquee', 'ignoree', 'echec')),
  raison text CHECK (
    raison IS NULL OR raison IN ('compte-inconnu', 'acces-retire', 'plus-ancien', 'ecartee', 'corrigee',
      'sans-distance', 'hors-limites', 'abandon', 'erreur')
  ),
  essais integer NOT NULL CHECK (essais >= 0),
  prochain_essai_le timestamptz,
  recue_le timestamptz NOT NULL,
  traitee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  -- Le même événement, envoyé dix fois, n'a qu'une ligne.
  CONSTRAINT receptions_evenement_key UNIQUE (fournisseur, evenement_id),
  CONSTRAINT receptions_etat_check CHECK (
    (statut = 'attente') = (prochain_essai_le IS NOT NULL) AND (statut = 'attente') = (traitee_le IS NULL)
  ),
  CONSTRAINT receptions_contenu_check CHECK (contenu IS NULL OR statut IN ('attente', 'echec')),
  CONSTRAINT receptions_motif_check CHECK (
    CASE statut WHEN 'attente' THEN true WHEN 'appliquee' THEN raison IS NULL ELSE raison IS NOT NULL END
  )
);
CREATE INDEX receptions_dues_idx ON receptions (prochain_essai_le) WHERE statut = 'attente';
CREATE INDEX receptions_usager_idx ON receptions (usager_id);
CREATE INDEX receptions_recue_idx ON receptions (recue_le);

CREATE TABLE sorties_ecartees (
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  fournisseur text NOT NULL CHECK (fournisseur IN ('essai')),
  identifiant text NOT NULL CHECK (char_length(identifiant) <= 200),
  par text NOT NULL CHECK (par IN ('personne', 'source')),
  ecartee_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (usager_id, fournisseur, identifiant)
);

-- Journal de l'équipe : reprise ou abandon d'un message en échec.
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
    'reception.abandonner'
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
    'campagne',
    'reception'
  )
);
