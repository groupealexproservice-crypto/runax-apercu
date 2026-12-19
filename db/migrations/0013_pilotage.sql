-- 0013 · Poste de pilotage : synthèse hebdo, alertes à valider, rappels.
-- Aucune colonne de programme. Une alerte ne modifie pas un plan.

CREATE TABLE syntheses_hebdo (
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  fin date NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  seances_rpe integer NOT NULL,
  charge integer NOT NULL,
  suffisant boolean NOT NULL,
  calcule_le timestamptz NOT NULL,
  PRIMARY KEY (usager_id, fin),
  CONSTRAINT syntheses_hebdo_nombres_check CHECK (seances_rpe >= 0 AND charge >= 0)
);

CREATE TABLE alertes_suivi (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  code text NOT NULL,
  statut text NOT NULL,
  fenetre_fin date NOT NULL,
  detail text NOT NULL,
  detectee_le timestamptz NOT NULL,
  decidee_le timestamptz,
  CONSTRAINT alertes_suivi_code_check CHECK (
    code IN ('charge-hausse', 'rpe-eleve', 'rpe-consecutif', 'silence', 'mots-cles')
  ),
  CONSTRAINT alertes_suivi_statut_check CHECK (
    statut IN ('detectee', 'a_valider_coach', 'validee_envoyee', 'ajustee_envoyee', 'ignoree')
  )
);

CREATE UNIQUE INDEX alertes_suivi_ouverte_key ON alertes_suivi (athlete_id, code, fenetre_fin)
  WHERE statut IN ('detectee', 'a_valider_coach');

CREATE TABLE preferences_rappels (
  usager_id text PRIMARY KEY REFERENCES usagers (id) ON DELETE CASCADE,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  actif boolean NOT NULL,
  delai_jours integer NOT NULL,
  mis_a_jour_le timestamptz NOT NULL,
  CONSTRAINT preferences_rappels_delai_check CHECK (delai_jours >= 1 AND delai_jours <= 14)
);

CREATE TABLE rappels_envoyes (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL,
  lu_le timestamptz,
  motif text NOT NULL
);
