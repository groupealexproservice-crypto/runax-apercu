-- 0014 · Tracé simplifié sans coordonnées, bilan de récupération facultatif, alertes de récupération.
-- Le tracé est un dessin normalisé. Aucune latitude ni longitude n'est écrite.

ALTER TABLE sorties ADD COLUMN trace_gps_json jsonb;
ALTER TABLE sorties ADD COLUMN trace_masquee boolean NOT NULL DEFAULT false;
ALTER TABLE sorties ADD CONSTRAINT sorties_trace_gps_json_check CHECK (
  trace_gps_json IS NULL OR (
    jsonb_typeof(trace_gps_json) = 'object'
    AND trace_gps_json ? 'pts'
    AND jsonb_typeof(trace_gps_json -> 'pts') = 'array'
    AND jsonb_array_length(trace_gps_json -> 'pts') BETWEEN 2 AND 200
  )
);

CREATE TABLE bilans_recuperation (
  athlete_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  date_bilan date NOT NULL,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  fatigue smallint,
  sommeil_min smallint,
  qualite_sommeil smallint,
  note text,
  saisi_le timestamptz NOT NULL,
  PRIMARY KEY (athlete_id, date_bilan),
  CONSTRAINT bilans_recuperation_fatigue_check CHECK (fatigue IS NULL OR (fatigue BETWEEN 1 AND 5)),
  CONSTRAINT bilans_recuperation_sommeil_check CHECK (sommeil_min IS NULL OR (sommeil_min BETWEEN 0 AND 960)),
  CONSTRAINT bilans_recuperation_qualite_check CHECK (qualite_sommeil IS NULL OR (qualite_sommeil BETWEEN 1 AND 5)),
  CONSTRAINT bilans_recuperation_note_check CHECK (note IS NULL OR char_length(note) <= 300)
);

ALTER TABLE alertes_suivi ADD COLUMN motif_decision text;
ALTER TABLE alertes_suivi DROP CONSTRAINT alertes_suivi_code_check;
ALTER TABLE alertes_suivi ADD CONSTRAINT alertes_suivi_code_check CHECK (
  code IN (
    'charge-hausse',
    'rpe-eleve',
    'rpe-consecutif',
    'silence',
    'mots-cles',
    'fatigue-elevee',
    'sommeil-bas',
    'surcharge-combinee',
    'fatigue-persistante'
  )
);
ALTER TABLE alertes_suivi DROP CONSTRAINT alertes_suivi_statut_check;
ALTER TABLE alertes_suivi ADD CONSTRAINT alertes_suivi_statut_check CHECK (
  statut IN (
    'detectee',
    'a_valider_coach',
    'validee_envoyee',
    'ajustee_envoyee',
    'ignoree',
    'validee',
    'ajustee'
  )
);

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
    'trace.lire'
  )
);
