-- 0033 · Essais des quiz de l'Académie (docs/academie.md). Une ligne par essai, que seule la personne peut lire.
-- Les modules lus restent dans profils_coureur.modules_termines (0012).

CREATE TABLE academie_essais (
  usager_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  module_id text NOT NULL CHECK (char_length(module_id) <= 64),
  -- 1 pour le premier essai de ce quiz.
  numero integer NOT NULL,
  -- Version du quiz que la personne avait sous les yeux.
  version text NOT NULL CHECK (char_length(version) <= 20),
  -- Choix par question ; une question sans réponse n'y est pas.
  reponses json NOT NULL,
  commence_le timestamptz NOT NULL,
  -- Vide tant que l'essai n'est pas envoyé, comme son résultat.
  corrige_le timestamptz,
  correctes integer,
  total integer,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (usager_id, module_id, numero),
  CONSTRAINT academie_essais_numero_check CHECK (numero BETWEEN 1 AND 50),
  CONSTRAINT academie_essais_correction_check CHECK (
    (corrige_le IS NULL) = (correctes IS NULL)
    AND (corrige_le IS NULL) = (total IS NULL)
    AND (corrige_le IS NULL OR (corrige_le >= commence_le AND total >= 1 AND correctes BETWEEN 0 AND total))
  )
);
