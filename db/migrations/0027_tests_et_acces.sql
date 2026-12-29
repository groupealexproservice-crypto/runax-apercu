-- 0027 · Performance Lab : tests, approbations des protocoles, accès d'un coach, avis et allures de référence
-- (docs/performance-lab.md).
--
-- 1. Le contenu d'un protocole est dans le code, avec sa version. La base garde qui l'a approuvé, quand et sur quelle
--    pièce : un contenu changé demande une nouvelle approbation.
-- 2. Résultats d'un test, avis d'un coach et raison d'une allure arrivent chiffrés (lib/serveur/coffre.ts).
-- 3. Un accès nomme une personne, des rubriques, un but et une fin. Fermé, il reste un an comme preuve, puis s'efface.
-- 4. Une allure de référence ne se modifie pas : la changer ajoute une version, et l'ancienne reste.
-- Ajout seulement : aucune donnée existante n'est touchée.

CREATE TABLE approbations_protocoles (
  id text PRIMARY KEY,
  protocole text NOT NULL CHECK (protocole IN ('palier-fixe', 'parole', 'trente-minutes', 'cinq-minutes')),
  version integer NOT NULL,
  -- Professionnel qui approuve, avec sa qualité, et la pièce qui le prouve (gardée hors du site).
  nom text NOT NULL,
  qualite text NOT NULL,
  reference text NOT NULL,
  approuve_le date NOT NULL,
  consigne_par_id text REFERENCES usagers (id) ON DELETE SET NULL,
  cree_le timestamptz NOT NULL,
  retiree_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT approbations_protocoles_version_check CHECK (version >= 1),
  CONSTRAINT approbations_protocoles_nom_check CHECK (char_length(nom) <= 120),
  CONSTRAINT approbations_protocoles_qualite_check CHECK (char_length(qualite) <= 120),
  CONSTRAINT approbations_protocoles_reference_check CHECK (char_length(reference) <= 200),
  CONSTRAINT approbations_protocoles_vide_check CHECK (nom <> '' AND qualite <> '' AND reference <> '')
);
CREATE UNIQUE INDEX approbations_protocoles_en_vigueur_idx ON approbations_protocoles (protocole, version)
  WHERE retiree_le IS NULL;
CREATE INDEX approbations_protocoles_consigne_par_idx ON approbations_protocoles (consigne_par_id)
  WHERE consigne_par_id IS NOT NULL;

CREATE TABLE tests_sportifs (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  protocole text NOT NULL CHECK (
    protocole IN ('palier-fixe', 'parole', 'trente-minutes', 'cinq-minutes', 'laboratoire')
  ),
  -- Version du protocole suivie ce jour-là.
  version integer NOT NULL,
  statut text NOT NULL CHECK (statut IN ('prevu', 'fait')),
  jour date NOT NULL,
  -- Conditions, résultats, encadrement et note, chiffrés ensemble ; vide tant que le test est prévu.
  contenu text,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  -- Un test par protocole et par jour : le même envoi, reçu deux fois, n'en ajoute qu'un.
  CONSTRAINT tests_sportifs_jour_key UNIQUE (usager_id, protocole, jour),
  CONSTRAINT tests_sportifs_version_check CHECK (version >= 1),
  CONSTRAINT tests_sportifs_statut_contenu_check CHECK ((statut = 'fait') = (contenu IS NOT NULL)),
  CONSTRAINT tests_sportifs_chiffre_check CHECK (
    char_length(contenu) <= 8000 AND contenu ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  )
);
CREATE INDEX tests_sportifs_usager_idx ON tests_sportifs (usager_id);

-- Mesure tirée d'un test : elle part avec lui.
ALTER TABLE mesures ADD COLUMN test_id text REFERENCES tests_sportifs (id) ON DELETE CASCADE;
ALTER TABLE mesures ADD CONSTRAINT mesures_test_check CHECK (
  CASE source WHEN 'test' THEN test_id IS NOT NULL WHEN 'laboratoire' THEN true ELSE test_id IS NULL END
);
CREATE INDEX mesures_test_idx ON mesures (test_id) WHERE test_id IS NOT NULL;

CREATE TABLE acces_lab (
  id text PRIMARY KEY,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  beneficiaire_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('coach')),
  -- Rubriques ouvertes, une par une.
  profil boolean NOT NULL,
  mesures boolean NOT NULL,
  tests boolean NOT NULL,
  comparaisons boolean NOT NULL,
  rapports boolean NOT NULL,
  but text NOT NULL CHECK (but IN ('suivi', 'course', 'bilan')),
  jusquau date NOT NULL,
  ouvert_le timestamptz NOT NULL,
  derniere_lecture timestamptz,
  ferme_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT acces_lab_personnes_check CHECK (athlete_id <> beneficiaire_id),
  CONSTRAINT acces_lab_rubriques_check CHECK (profil OR mesures OR tests OR comparaisons OR rapports)
);
CREATE UNIQUE INDEX acces_lab_ouvert_idx ON acces_lab (athlete_id, beneficiaire_id) WHERE ferme_le IS NULL;
CREATE INDEX acces_lab_athlete_idx ON acces_lab (athlete_id);
CREATE INDEX acces_lab_beneficiaire_idx ON acces_lab (beneficiaire_id);

-- Avis d'un coach sur un test, une comparaison ou un rapport. Il reste à l'athlète quand l'accès se ferme.
CREATE TABLE revues (
  id text PRIMARY KEY,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  test_id text REFERENCES tests_sportifs (id) ON DELETE CASCADE,
  comparaison_id text REFERENCES comparaisons (id) ON DELETE CASCADE,
  rapport_id text REFERENCES rapports (id) ON DELETE CASCADE,
  avis text NOT NULL CHECK (avis IN ('valide', 'a-refaire', 'commentaire')),
  commentaire text NOT NULL,
  cree_le timestamptz NOT NULL,
  modifie_le timestamptz NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT revues_personnes_check CHECK (athlete_id <> auteur_id),
  CONSTRAINT revues_objet_check CHECK (num_nonnulls(test_id, comparaison_id, rapport_id) = 1),
  CONSTRAINT revues_chiffre_check CHECK (
    char_length(commentaire) <= 8000
    AND commentaire ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  )
);
-- Un seul avis par personne et par objet : le changer remplace le précédent.
CREATE UNIQUE INDEX revues_test_idx ON revues (test_id, auteur_id) WHERE test_id IS NOT NULL;
CREATE UNIQUE INDEX revues_comparaison_idx ON revues (comparaison_id, auteur_id) WHERE comparaison_id IS NOT NULL;
CREATE UNIQUE INDEX revues_rapport_idx ON revues (rapport_id, auteur_id) WHERE rapport_id IS NOT NULL;
CREATE INDEX revues_athlete_idx ON revues (athlete_id);
CREATE INDEX revues_auteur_idx ON revues (auteur_id);

-- Performance dont se tirent les allures d'une personne. Une seule est en vigueur, une seule attend une décision.
CREATE TABLE references_allure (
  id text PRIMARY KEY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  version integer NOT NULL,
  statut text NOT NULL CHECK (statut IN ('proposee', 'a-valider', 'en-vigueur', 'remplacee', 'refusee')),
  origine text NOT NULL CHECK (origine IN ('journal', 'test', 'saisie', 'coach', 'retour')),
  distance_m integer NOT NULL,
  duree_s integer NOT NULL,
  realisee_le date NOT NULL,
  -- Sortie ou test d'où elle vient ; vide s'ils ont été supprimés depuis.
  sortie_id text REFERENCES sorties (id) ON DELETE SET NULL,
  test_id text REFERENCES tests_sportifs (id) ON DELETE SET NULL,
  -- Version reprise par un retour en arrière.
  retour_vers integer,
  -- Coach qui propose, ou qui a décidé.
  coach_id text REFERENCES usagers (id) ON DELETE SET NULL,
  raison text NOT NULL,
  cree_le timestamptz NOT NULL,
  decidee_le timestamptz,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  CONSTRAINT references_allure_version_key UNIQUE (usager_id, version),
  CONSTRAINT references_allure_version_check CHECK (version >= 1),
  CONSTRAINT references_allure_performance_check CHECK (distance_m BETWEEN 1000 AND 100000 AND duree_s BETWEEN 1 AND 86400),
  CONSTRAINT references_allure_retour_check CHECK ((origine = 'retour') = (retour_vers IS NOT NULL)),
  CONSTRAINT references_allure_decision_check CHECK ((statut IN ('proposee', 'a-valider')) = (decidee_le IS NULL)),
  CONSTRAINT references_allure_chiffre_check CHECK (
    char_length(raison) <= 4000 AND raison ~ '^c1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]*$'
  )
);
CREATE UNIQUE INDEX references_allure_en_vigueur_idx ON references_allure (usager_id) WHERE statut = 'en-vigueur';
CREATE UNIQUE INDEX references_allure_attente_idx ON references_allure (usager_id)
  WHERE statut IN ('proposee', 'a-valider');
CREATE INDEX references_allure_sortie_idx ON references_allure (sortie_id) WHERE sortie_id IS NOT NULL;
CREATE INDEX references_allure_test_idx ON references_allure (test_id) WHERE test_id IS NOT NULL;
CREATE INDEX references_allure_coach_idx ON references_allure (coach_id) WHERE coach_id IS NOT NULL;

-- Journal d'audit : approbation d'un protocole notée ou retirée par l'équipe.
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
    'protocole.approuver',
    'protocole.retirer'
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
    'protocole'
  )
);
