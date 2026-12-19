-- 0011 · Horloge Stripe de l'abonnement, distincte de l'heure de réception.
-- Null pour les lignes déjà présentes : le prochain avis Stripe pose l'horloge.
-- L'heure de réception ne doit pas écarter un avis plus récent.

ALTER TABLE abonnements ADD COLUMN evenement_le timestamptz;
