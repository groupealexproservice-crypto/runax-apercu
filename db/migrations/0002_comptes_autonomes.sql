-- 0002 · Comptes autonomes (lot A, A1 2e partie) : adresse vérifiée, langue des courriels, jetons à usage unique et
-- file d'envoi des courriels.
--
-- - Les comptes existants gardent une adresse non vérifiée (null) et reçoivent leurs courriels en français.
-- - Jetons : seule l'empreinte SHA-256 est gardée ; le jeton n'existe que dans le courriel envoyé.
-- - File d'envoi : ni adresse, ni texte, ni jeton. Au moment de l'envoi, la tâche planifiée relit l'adresse et la
--   langue du compte, crée le jeton s'il en faut un et compose le message.
-- - Jetons et messages disparaissent avec le compte (ON DELETE CASCADE).

ALTER TABLE usagers ADD COLUMN courriel_verifie_le timestamptz;
ALTER TABLE usagers ADD COLUMN langue text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en'));

CREATE TABLE jetons (
  empreinte text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  type_jeton text NOT NULL CHECK (type_jeton IN ('reinitialisation', 'verification')),
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  expire_le timestamptz NOT NULL,
  utilise_le timestamptz,
  CONSTRAINT jetons_expiration_apres_creation CHECK (expire_le > cree_le)
);
CREATE INDEX jetons_usager_id_idx ON jetons (usager_id);
CREATE INDEX jetons_expire_le_idx ON jetons (expire_le);

CREATE TABLE courriels (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  modele text NOT NULL CHECK (modele IN ('verification', 'reinitialisation', 'mot-de-passe-modifie')),
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  a_envoyer_le timestamptz NOT NULL,
  perime_le timestamptz NOT NULL,
  statut text NOT NULL CHECK (statut IN ('en-attente', 'en-cours', 'envoye', 'echec', 'annule')),
  tentatives integer NOT NULL CHECK (tentatives >= 0),
  verrouille_le timestamptz,
  traite_le timestamptz,
  erreur text
);
-- Messages à traiter, du plus ancien dû au plus récent.
CREATE INDEX courriels_a_traiter_idx ON courriels (a_envoyer_le, ordre) WHERE statut IN ('en-attente', 'en-cours');
-- Limite d'envoi par compte et par modèle (par exemple trois liens de réinitialisation par heure).
CREATE INDEX courriels_usager_modele_idx ON courriels (usager_id, modele, cree_le);
