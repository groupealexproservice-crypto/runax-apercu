-- 0015 · Cadence, empreinte du fichier importé et tours, sans coordonnées.
-- Une valeur absente du fichier reste nulle.

ALTER TABLE sorties ADD COLUMN cadence_moyenne smallint;
ALTER TABLE sorties ADD COLUMN empreinte_fichier text;
ALTER TABLE sorties ADD COLUMN tours_json jsonb;

ALTER TABLE sorties ADD CONSTRAINT sorties_cadence_moyenne_check CHECK (
  cadence_moyenne IS NULL OR (cadence_moyenne BETWEEN 20 AND 300)
);
ALTER TABLE sorties ADD CONSTRAINT sorties_empreinte_fichier_check CHECK (
  empreinte_fichier IS NULL OR empreinte_fichier ~ '^[a-f0-9]{64}$'
);
ALTER TABLE sorties ADD CONSTRAINT sorties_tours_json_check CHECK (
  tours_json IS NULL OR (
    jsonb_typeof(tours_json) = 'object'
    AND tours_json ? 'items'
    AND jsonb_typeof(tours_json -> 'items') = 'array'
    AND jsonb_array_length(tours_json -> 'items') BETWEEN 1 AND 200
  )
);

CREATE UNIQUE INDEX sorties_empreinte_auteur_idx
  ON sorties (auteur_id, empreinte_fichier)
  WHERE empreinte_fichier IS NOT NULL;
