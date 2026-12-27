-- 0028 · Charge hebdomadaire nullable.
-- Une charge absente n’est plus écrite comme 0. Les lignes déjà stockées ne sont pas réécrites :
-- un zéro historique reste 0. L’affichage continue de s’appuyer sur `suffisant`.

ALTER TABLE syntheses_hebdo ALTER COLUMN charge DROP NOT NULL;

ALTER TABLE syntheses_hebdo DROP CONSTRAINT syntheses_hebdo_nombres_check;

ALTER TABLE syntheses_hebdo
  ADD CONSTRAINT syntheses_hebdo_nombres_check
  CHECK (seances_rpe >= 0 AND (charge IS NULL OR charge >= 0));
