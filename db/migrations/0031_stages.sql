-- 0031 · Stages de course et demandes d'intérêt (docs/stages.md).
--
-- 1. L'équipe écrit un stage en français et en anglais, le relit, le publie, le ferme, puis l'archive. Aucune colonne de
--    prix : rien ne se vend ni ne se réserve ici.
-- 2. Le programme se garde par numéro de journée : décaler les dates ne le perd pas.
-- 3. Une demande d'intérêt ne porte aucun texte libre, donc aucune donnée de santé : seulement qui, quand, dans quelle
--    langue, l'accord lu et la version du stage lue. La retirer efface la ligne ; elle part aussi avec le compte.
-- 4. Le journal de l'équipe reçoit les gestes sur un stage, et chaque lecture de la liste des demandes.
-- Ajout seulement : aucune donnée existante n'est touchée.

CREATE TABLE stages (
  id text PRIMARY KEY,
  slug text NOT NULL,
  statut text NOT NULL CHECK (statut IN ('brouillon', 'publie', 'ferme', 'archive')),
  titre_fr text NOT NULL CHECK (char_length(titre_fr) <= 80),
  titre_en text NOT NULL CHECK (char_length(titre_en) <= 80),
  resume_fr text NOT NULL CHECK (char_length(resume_fr) <= 200),
  resume_en text NOT NULL CHECK (char_length(resume_en) <= 200),
  lieu_fr text NOT NULL CHECK (char_length(lieu_fr) <= 120),
  lieu_en text NOT NULL CHECK (char_length(lieu_en) <= 120),
  description_fr text NOT NULL CHECK (char_length(description_fr) <= 2000),
  description_en text NOT NULL CHECK (char_length(description_en) <= 2000),
  -- Qui organise et qui encadre.
  encadrement_fr text NOT NULL CHECK (char_length(encadrement_fr) <= 1000),
  encadrement_en text NOT NULL CHECK (char_length(encadrement_en) <= 1000),
  conditions_fr text NOT NULL CHECK (char_length(conditions_fr) <= 2000),
  conditions_en text NOT NULL CHECK (char_length(conditions_en) <= 2000),
  debut date NOT NULL,
  fin date NOT NULL,
  fuseau text NOT NULL CHECK (char_length(fuseau) <= 64),
  niveau text NOT NULL CHECK (niveau IN ('tous', 'decouverte', 'regulier', 'avance')),
  -- Vides tant que l'équipe ne les connaît pas : une place inconnue n'est pas zéro place.
  places integer,
  demandes_max integer,
  -- Adresse de l'équipe montrée sur la page ; vide dans un brouillon.
  contact text NOT NULL,
  -- Augmente quand les dates, le lieu ou le niveau changent après la publication.
  version integer NOT NULL,
  -- Relecture du contenu tel qu'il est : tout changement la retire.
  relu_le timestamptz,
  relu_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cree_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  publie_le timestamptz,
  ferme_le timestamptz,
  motif_fermeture text CHECK (motif_fermeture IN ('closes', 'complet', 'annule')),
  archive_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT stages_slug_key UNIQUE (slug),
  CONSTRAINT stages_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 60),
  CONSTRAINT stages_dates_check CHECK (fin BETWEEN debut AND debut + 30),
  CONSTRAINT stages_places_check CHECK (places BETWEEN 1 AND 500),
  CONSTRAINT stages_demandes_max_check CHECK (demandes_max BETWEEN 1 AND 2000),
  CONSTRAINT stages_contact_check CHECK (contact = '' OR (contact LIKE '%_@_%' AND char_length(contact) <= 254)),
  CONSTRAINT stages_version_check CHECK (version >= 1),
  CONSTRAINT stages_relecture_check CHECK (relu_le IS NOT NULL OR relu_par_id IS NULL),
  CONSTRAINT stages_publication_check CHECK ((statut = 'brouillon') = (publie_le IS NULL)),
  CONSTRAINT stages_fermeture_check CHECK (
    (ferme_le IS NULL) = (motif_fermeture IS NULL)
    AND (statut = 'archive' OR (statut = 'ferme') = (ferme_le IS NOT NULL))
  ),
  CONSTRAINT stages_archivage_check CHECK ((statut = 'archive') = (archive_le IS NOT NULL))
);
CREATE INDEX stages_relu_par_idx ON stages (relu_par_id) WHERE relu_par_id IS NOT NULL;
CREATE INDEX stages_cree_par_idx ON stages (cree_par_id) WHERE cree_par_id IS NOT NULL;

CREATE TABLE stage_jours (
  stage_id text NOT NULL REFERENCES stages (id) ON DELETE CASCADE,
  -- 1 pour le premier jour du stage.
  numero integer NOT NULL,
  titre_fr text NOT NULL CHECK (char_length(titre_fr) <= 80),
  titre_en text NOT NULL CHECK (char_length(titre_en) <= 80),
  texte_fr text NOT NULL CHECK (char_length(texte_fr) <= 1000),
  texte_en text NOT NULL CHECK (char_length(texte_en) <= 1000),
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (stage_id, numero),
  CONSTRAINT stage_jours_numero_check CHECK (numero BETWEEN 1 AND 31)
);

-- Une ligne par personne et par stage : deux envois n'en font qu'une.
CREATE TABLE stage_interets (
  stage_id text NOT NULL REFERENCES stages (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  langue text NOT NULL CHECK (langue IN ('fr', 'en')),
  accord_version text NOT NULL CHECK (char_length(accord_version) <= 20),
  -- Version du stage que la personne avait sous les yeux.
  version_lue integer NOT NULL,
  -- L'équipe note qu'elle lui a écrit ; la personne le voit.
  contacte_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (stage_id, usager_id),
  CONSTRAINT stage_interets_version_lue_check CHECK (version_lue >= 1),
  CONSTRAINT stage_interets_contact_check CHECK (contacte_le >= cree_le)
);
CREATE INDEX stage_interets_usager_idx ON stage_interets (usager_id);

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
    'stage.lire-demandes'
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
    'stage'
  )
);
