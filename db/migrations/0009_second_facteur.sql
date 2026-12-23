-- 0009 · Second facteur (application d'authentification) sur le compte.
--
-- - Trois colonnes, toutes vides ou le secret et les codes ensemble. La date d'activation peut rester vide tant que
--   la personne n'a pas confirmé un premier code : la connexion n'exige alors pas encore le second facteur.
-- - Les codes de secours sont des empreintes, jamais les codes en clair. Le secret TOTP reste sur le serveur : il
--   n'entre ni dans l'export du compte, ni dans un courriel.
-- - Nouveau type de jeton « second-facteur » : défi de quelques minutes après un mot de passe juste, quand le second
--   facteur est actif. Il ne part dans aucun courriel et ne garde aucune adresse.

ALTER TABLE usagers ADD COLUMN second_facteur_secret text;
ALTER TABLE usagers ADD COLUMN second_facteur_codes text;
ALTER TABLE usagers ADD COLUMN second_facteur_active_le timestamptz;
-- Dernière période TOTP acceptée (pas de 30 secondes). Une période égale ou plus ancienne est refusée.
ALTER TABLE usagers ADD COLUMN second_facteur_dernier_pas integer;
ALTER TABLE usagers ADD CONSTRAINT usagers_second_facteur
  CHECK (
    (
      second_facteur_secret IS NULL
      AND second_facteur_codes IS NULL
      AND second_facteur_active_le IS NULL
      AND second_facteur_dernier_pas IS NULL
    )
    OR (second_facteur_secret IS NOT NULL AND second_facteur_codes IS NOT NULL)
  );

ALTER TABLE jetons DROP CONSTRAINT jetons_type_jeton_check;
ALTER TABLE jetons ADD CONSTRAINT jetons_type_jeton_check
  CHECK (type_jeton IN (
    'reinitialisation', 'verification', 'changement-adresse', 'retablissement-adresse', 'second-facteur'
  ));
