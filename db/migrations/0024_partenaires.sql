-- 0024 · Partenaires des challenges collectifs : marques, lots, codes, demandes et tirages (docs/partenaires.md).
--
-- 1. Une marque ne s'affiche qu'avec un accord signé, daté, dont la référence est notée. Un compte du site peut ouvrir son
--    espace partenaire, où il ne lit que des sommes.
-- 2. Un partenariat relie une marque à un challenge ; ses lots et ses codes s'y rattachent.
-- 3. Une demande de partenariat vient d'un formulaire public ; elle est gardée 12 mois.
-- 4. Un tirage est simulé, ou réel. Un seul tirage réel par semaine ; le serveur le refuse tant qu'il manque une
--    validation. L'ordre des personnes vient de la graine : il se refait et se vérifie.
-- Ajout seulement : aucune donnée existante n'est touchée.

CREATE TABLE marques (
  id text PRIMARY KEY,
  nom text NOT NULL CHECK (char_length(nom) <= 80),
  site text,
  presentation_fr text NOT NULL CHECK (char_length(presentation_fr) <= 300),
  presentation_en text NOT NULL CHECK (char_length(presentation_en) <= 300),
  statut text NOT NULL CHECK (statut IN ('prospect', 'active', 'terminee')),
  -- Exemple servant à essayer la plateforme, dit partout où il s'affiche.
  demonstration boolean NOT NULL,
  accord_le date,
  -- Où le document signé est classé, jamais le document.
  accord_reference text CHECK (char_length(accord_reference) <= 200),
  terminee_le timestamptz,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT marques_site_check CHECK (site IS NULL OR (site LIKE 'https://%' AND char_length(site) <= 200)),
  CONSTRAINT marques_accord_check CHECK (
    (statut = 'prospect') = (accord_le IS NULL) AND (accord_le IS NULL) = (accord_reference IS NULL)
  ),
  CONSTRAINT marques_fin_check CHECK ((statut = 'terminee') = (terminee_le IS NOT NULL))
);

CREATE TABLE marque_acces (
  marque_id text NOT NULL REFERENCES marques (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  ouvert_le timestamptz NOT NULL,
  ouvert_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (marque_id, usager_id)
);
CREATE INDEX marque_acces_usager_idx ON marque_acces (usager_id);
CREATE INDEX marque_acces_ouvert_par_idx ON marque_acces (ouvert_par_id) WHERE ouvert_par_id IS NOT NULL;

CREATE TABLE partenariats (
  id text PRIMARY KEY,
  marque_id text NOT NULL REFERENCES marques (id) ON DELETE CASCADE,
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  statut text NOT NULL CHECK (statut IN ('propose', 'approuve', 'retire')),
  texte_fr text NOT NULL CHECK (char_length(texte_fr) <= 300),
  texte_en text NOT NULL CHECK (char_length(texte_en) <= 300),
  -- Ce qui est convenu : lu par l'équipe et par la marque, jamais par le public.
  brief text NOT NULL CHECK (char_length(brief) <= 1000),
  approuve_le timestamptz,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT partenariats_marque_id_campagne_id_key UNIQUE (marque_id, campagne_id),
  CONSTRAINT partenariats_approbation_check CHECK ((statut = 'approuve') = (approuve_le IS NOT NULL))
);
CREATE INDEX partenariats_campagne_idx ON partenariats (campagne_id);

CREATE TABLE lots (
  id text PRIMARY KEY,
  partenariat_id text NOT NULL REFERENCES partenariats (id) ON DELETE CASCADE,
  -- Semaine dont le tirage donne ce lot ; 0 pour le tirage final.
  semaine integer NOT NULL,
  titre_fr text NOT NULL CHECK (char_length(titre_fr) <= 80),
  titre_en text NOT NULL CHECK (char_length(titre_en) <= 80),
  details_fr text NOT NULL CHECK (char_length(details_fr) <= 500),
  details_en text NOT NULL CHECK (char_length(details_en) <= 500),
  quantite integer NOT NULL,
  valeur_cents integer,
  -- Disponibilité confirmée par la marque, ou par l'équipe d'après un écrit de la marque. Corriger le lot la retire.
  confirme_le timestamptz,
  confirme_par text CHECK (confirme_par IN ('marque', 'equipe')),
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT lots_semaine_check CHECK (semaine BETWEEN 0 AND 60),
  CONSTRAINT lots_quantite_check CHECK (quantite BETWEEN 1 AND 1000),
  CONSTRAINT lots_valeur_check CHECK (valeur_cents IS NULL OR valeur_cents BETWEEN 1 AND 1000000),
  CONSTRAINT lots_confirmation_check CHECK ((confirme_le IS NULL) = (confirme_par IS NULL))
);
CREATE INDEX lots_partenariat_idx ON lots (partenariat_id);

CREATE TABLE avantages (
  id text PRIMARY KEY,
  partenariat_id text NOT NULL REFERENCES partenariats (id) ON DELETE CASCADE,
  titre_fr text NOT NULL CHECK (char_length(titre_fr) <= 80),
  titre_en text NOT NULL CHECK (char_length(titre_en) <= 80),
  conditions_fr text NOT NULL CHECK (char_length(conditions_fr) <= 500),
  conditions_en text NOT NULL CHECK (char_length(conditions_en) <= 500),
  code text NOT NULL,
  acces text NOT NULL CHECK (acces IN ('inscrits', 'sortie-comptee')),
  debut date NOT NULL,
  fin date NOT NULL,
  confirme_le timestamptz,
  confirme_par text CHECK (confirme_par IN ('marque', 'equipe')),
  -- Nombre d'utilisations donné par la marque ; vide tant qu'elle ne l'a pas donné.
  utilisations integer,
  utilisations_le timestamptz,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT avantages_code_check CHECK (code ~ '^[A-Za-z0-9_-]{3,40}$'),
  CONSTRAINT avantages_dates_check CHECK (fin >= debut),
  CONSTRAINT avantages_confirmation_check CHECK ((confirme_le IS NULL) = (confirme_par IS NULL)),
  CONSTRAINT avantages_utilisations_check CHECK (
    (utilisations IS NULL) = (utilisations_le IS NULL)
    AND (utilisations IS NULL OR utilisations BETWEEN 0 AND 1000000)
  )
);
CREATE INDEX avantages_partenariat_idx ON avantages (partenariat_id);

-- Une ligne par personne et par code, quel que soit le nombre de lectures.
CREATE TABLE codes_remis (
  avantage_id text NOT NULL REFERENCES avantages (id) ON DELETE CASCADE,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  remis_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (avantage_id, usager_id)
);
CREATE INDEX codes_remis_usager_idx ON codes_remis (usager_id);

CREATE TABLE demandes_partenariat (
  id text PRIMARY KEY,
  entreprise text NOT NULL CHECK (char_length(entreprise) <= 120),
  nom text NOT NULL CHECK (char_length(nom) <= 80),
  courriel text NOT NULL CHECK (char_length(courriel) <= 254),
  message text NOT NULL CHECK (char_length(message) <= 2000),
  langue text NOT NULL CHECK (langue IN ('fr', 'en')),
  -- Version du texte accepté avant l'envoi.
  accord_version text NOT NULL CHECK (char_length(accord_version) <= 20),
  statut text NOT NULL CHECK (statut IN ('nouvelle', 'traitee')),
  recue_le timestamptz NOT NULL,
  traitee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT demandes_partenariat_traitement_check CHECK ((statut = 'traitee') = (traitee_le IS NOT NULL))
);
CREATE INDEX demandes_partenariat_recue_idx ON demandes_partenariat (recue_le);

CREATE TABLE concours (
  campagne_id text PRIMARY KEY REFERENCES campagnes (id) ON DELETE CASCADE,
  -- Règles du tirage, relues et contrôlées par l'application avant chaque usage.
  regles json NOT NULL,
  -- Ouverture d'un concours réel, une fois toutes les validations notées ; ses règles ne changent plus ensuite.
  ouvert_le timestamptz,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY
);

CREATE TABLE concours_validations (
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('juridique', 'reglement', 'territoires', 'lots', 'reclamations', 'renseignements')
  ),
  reference text NOT NULL CHECK (char_length(reference) <= 200),
  validee_le timestamptz NOT NULL,
  notee_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (campagne_id, type)
);
CREATE INDEX concours_validations_notee_par_idx ON concours_validations (notee_par_id) WHERE notee_par_id IS NOT NULL;

CREATE TABLE tirages (
  id text PRIMARY KEY,
  campagne_id text NOT NULL REFERENCES campagnes (id) ON DELETE CASCADE,
  semaine integer NOT NULL,
  nature text NOT NULL CHECK (nature IN ('simulation', 'reel')),
  graine text NOT NULL,
  -- Nombre de personnes admises et empreinte de leur liste, au moment du tirage.
  candidats integer NOT NULL,
  empreinte text NOT NULL,
  -- Règles appliquées à ce tirage.
  regles json NOT NULL,
  fait_le timestamptz NOT NULL,
  fait_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT tirages_semaine_check CHECK (semaine BETWEEN 0 AND 60),
  CONSTRAINT tirages_preuve_check CHECK (
    graine ~ '^[0-9a-f]{64}$' AND empreinte ~ '^[0-9a-f]{64}$' AND candidats >= 0
  )
);
CREATE UNIQUE INDEX tirages_reel_idx ON tirages (campagne_id, semaine) WHERE nature = 'reel';
CREATE INDEX tirages_campagne_idx ON tirages (campagne_id, semaine);
CREATE INDEX tirages_simules_idx ON tirages (fait_le) WHERE nature = 'simulation';
CREATE INDEX tirages_fait_par_idx ON tirages (fait_par_id) WHERE fait_par_id IS NOT NULL;

CREATE TABLE gagnants (
  tirage_id text NOT NULL REFERENCES tirages (id) ON DELETE CASCADE,
  -- Place dans l'ordre du tirage.
  rang integer NOT NULL,
  usager_id text REFERENCES usagers (id) ON DELETE SET NULL,
  lot_id text NOT NULL REFERENCES lots (id) ON DELETE CASCADE,
  statut text NOT NULL CHECK (statut IN ('tire', 'verifie', 'accepte', 'remis', 'ecarte')),
  raison text CHECK (raison IN ('non-admissible', 'refus', 'sans-reponse')),
  repondre_avant date,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (tirage_id, rang),
  CONSTRAINT gagnants_rang_check CHECK (rang >= 1),
  CONSTRAINT gagnants_ecart_check CHECK ((statut = 'ecarte') = (raison IS NOT NULL))
);
CREATE INDEX gagnants_usager_idx ON gagnants (usager_id) WHERE usager_id IS NOT NULL;
CREATE INDEX gagnants_lot_idx ON gagnants (lot_id);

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
    'demande.supprimer'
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
    'demande'
  )
);
