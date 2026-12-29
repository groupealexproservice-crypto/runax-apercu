-- La fermeture d’un accord remplacé conserve les données. Seul un retrait explicite prouvé justifie l’effacement.
-- Les anciennes lignes gardent une cause inconnue, sans déduire une intention de leur seule date de fin.
ALTER TABLE consentements ADD COLUMN cause_fin text
  CHECK (cause_fin IS NULL OR (retire_le IS NOT NULL AND cause_fin IN ('retrait', 'renouvellement')));

ALTER TABLE revocations DROP CONSTRAINT revocations_type_check;
ALTER TABLE revocations ADD CONSTRAINT revocations_type_check CHECK (type IN (
  'ouverture', 'battement', 'sante', 'recuperation', 'renouvellement-accord', 'suivi', 'partage', 'sortie', 'compte'
));
