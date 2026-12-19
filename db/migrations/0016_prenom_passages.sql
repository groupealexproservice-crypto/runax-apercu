-- 0016 · Prénom d’affichage, et temps de passage au kilomètre sans coordonnées.
-- Un prénom vide laisse le salut « Bonjour ». Les passages absents restent nuls.

ALTER TABLE usagers ADD COLUMN prenom text NOT NULL DEFAULT '';
ALTER TABLE usagers ADD CONSTRAINT usagers_prenom_check CHECK (char_length(prenom) <= 40);

ALTER TABLE sorties ADD COLUMN passages_json jsonb;
ALTER TABLE sorties ADD CONSTRAINT sorties_passages_json_check CHECK (
  passages_json IS NULL OR (
    jsonb_typeof(passages_json) = 'object'
    AND passages_json ->> 'v' = '1'
    AND jsonb_typeof(passages_json -> 'secondes') = 'array'
    AND jsonb_array_length(passages_json -> 'secondes') BETWEEN 1 AND 200
  )
);
