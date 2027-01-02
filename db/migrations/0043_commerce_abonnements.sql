-- 0043 · Catalogue des quatre offres : forfait de l'abonnement, factures, remboursements, relances.
--
-- Les abonnements déjà présents restent du coaching humain s'ils ne sont pas « aucun ».
-- Une facture n'existe que si un avis de paiement l'a enregistrée. Aucun montant d'exemple.

ALTER TABLE abonnements ADD COLUMN forfait text NOT NULL DEFAULT 'free';
UPDATE abonnements SET forfait = 'human-coach' WHERE statut <> 'aucun';
ALTER TABLE abonnements ADD CONSTRAINT abonnements_forfait_check
  CHECK (forfait IN ('free', 'plus', 'performance', 'human-coach'));

CREATE TABLE factures_abonnement (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  forfait text NOT NULL CHECK (forfait IN ('free', 'plus', 'performance', 'human-coach')),
  statut text NOT NULL CHECK (statut IN ('ouverte', 'payee', 'impayee', 'annulee', 'remboursee')),
  ht_cents integer NOT NULL CHECK (ht_cents >= 0),
  tps_cents integer NOT NULL CHECK (tps_cents >= 0),
  tvq_cents integer NOT NULL CHECK (tvq_cents >= 0),
  ttc_cents integer NOT NULL CHECK (ttc_cents >= 0),
  devise text NOT NULL CHECK (devise = 'CAD'),
  periode_debut timestamptz,
  periode_fin timestamptz,
  stripe_invoice_id text,
  cree_le timestamptz NOT NULL,
  CONSTRAINT factures_abonnement_ttc_egal_check CHECK (ttc_cents = ht_cents + tps_cents + tvq_cents)
);
CREATE UNIQUE INDEX factures_abonnement_stripe_key ON factures_abonnement (stripe_invoice_id)
  WHERE stripe_invoice_id IS NOT NULL;
CREATE INDEX factures_abonnement_usager_idx ON factures_abonnement (usager_id);

CREATE TABLE remboursements_abonnement (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  facture_id text NOT NULL REFERENCES factures_abonnement (id) ON DELETE CASCADE,
  montant_cents integer NOT NULL CHECK (montant_cents > 0),
  motif text NOT NULL CHECK (char_length(motif) <= 200),
  stripe_refund_id text,
  cree_le timestamptz NOT NULL
);
CREATE UNIQUE INDEX remboursements_abonnement_stripe_key ON remboursements_abonnement (stripe_refund_id)
  WHERE stripe_refund_id IS NOT NULL;
CREATE INDEX remboursements_abonnement_usager_idx ON remboursements_abonnement (usager_id);

CREATE TABLE relances_paiement (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  facture_id text REFERENCES factures_abonnement (id) ON DELETE SET NULL,
  rang integer NOT NULL CHECK (rang >= 1 AND rang <= 3),
  statut text NOT NULL CHECK (statut IN ('envoyee', 'epuisee')),
  cree_le timestamptz NOT NULL
);
CREATE INDEX relances_paiement_usager_idx ON relances_paiement (usager_id);
