-- 0025 · Notifications d'un challenge collectif : départ, semaine validée, nouveau règlement, rappel (docs/challenges.md).
--
-- 1. Un avis parle d'un club ou d'un challenge, jamais des deux ; une semaine n'est nommée que pour ce qui la concerne.
-- 2. Deux réglages de plus. Le rappel, qui invite à courir, attend que la personne le demande.
-- 3. Le départ d'un challenge et le rappel d'une semaine ne partent qu'une fois : leur date est gardée.

ALTER TABLE avis
  ALTER COLUMN club_id DROP NOT NULL,
  ADD COLUMN campagne_id text REFERENCES campagnes (id) ON DELETE CASCADE,
  ADD COLUMN periode_id text REFERENCES campagne_periodes (id) ON DELETE CASCADE;

ALTER TABLE avis DROP CONSTRAINT avis_type_check;
ALTER TABLE avis ADD CONSTRAINT avis_type_check CHECK (
  type IN (
    'sortie-nouvelle',
    'sortie-modifiee',
    'sortie-annulee',
    'sortie-rappel',
    'publication',
    'club-role',
    'club-retrait',
    'challenge-depart',
    'challenge-semaine',
    'challenge-reglement',
    'challenge-rappel'
  )
);
ALTER TABLE avis ADD CONSTRAINT avis_sujet_check CHECK (
  (type LIKE 'challenge-%') = (campagne_id IS NOT NULL)
  AND (type LIKE 'challenge-%') = (club_id IS NULL)
);
ALTER TABLE avis ADD CONSTRAINT avis_semaine_check CHECK (
  (type IN ('challenge-semaine', 'challenge-rappel')) = (periode_id IS NOT NULL)
);
CREATE INDEX avis_campagne_idx ON avis (campagne_id) WHERE campagne_id IS NOT NULL;
CREATE INDEX avis_periode_idx ON avis (periode_id) WHERE periode_id IS NOT NULL;

-- Une valeur de départ pour les lignes existantes, puis plus aucune : le serveur écrit toujours les deux.
ALTER TABLE preferences_avis
  ADD COLUMN challenges boolean NOT NULL DEFAULT true,
  ADD COLUMN rappels_challenge boolean NOT NULL DEFAULT false;
ALTER TABLE preferences_avis
  ALTER COLUMN challenges DROP DEFAULT,
  ALTER COLUMN rappels_challenge DROP DEFAULT;

ALTER TABLE campagnes ADD COLUMN depart_annonce_le timestamptz;
ALTER TABLE campagne_periodes ADD COLUMN rappelee_le timestamptz;
