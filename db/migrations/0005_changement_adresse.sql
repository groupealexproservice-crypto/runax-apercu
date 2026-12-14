-- 0005 · Changement de l'adresse courriel par la personne, confirmé à la nouvelle adresse.
--
-- - La nouvelle adresse attend dans le compte jusqu'à sa confirmation ; elle ne remplace l'adresse du compte qu'à ce
--   moment. Les comptes existants n'ont aucune demande en cours.
-- - Nouveau type de jeton et deux nouveaux modèles de courriel : le lien envoyé à la nouvelle adresse, et l'avis
--   envoyé à l'ancienne une fois le changement fait.
-- - Cet avis est le seul message de la file qui garde une adresse (« destinataire ») : l'ancienne, que le compte n'a
--   plus. Elle est effacée dès que le message est envoyé, abandonné ou annulé.
-- - « Ce n'était pas moi » : l'avis porte un lien, valable 7 jours, qui rétablit l'ancienne adresse et fait choisir un
--   nouveau mot de passe. Son jeton est le seul qui garde une adresse (« courriel_a_retablir ») ; elle part avec lui,
--   quand la purge retire les jetons expirés. Dès le changement, tant que l'avis attend son envoi puis tant que ce
--   lien vaut, aucun autre compte ne peut prendre l'ancienne adresse.
-- - Après un rétablissement, un avis sans lien part vers l'adresse remplacée (« adresse-retablie »).

ALTER TABLE usagers ADD COLUMN courriel_en_attente text;
ALTER TABLE usagers ADD COLUMN courriel_en_attente_le timestamptz;
ALTER TABLE usagers ADD CONSTRAINT usagers_courriel_en_attente_date
  CHECK ((courriel_en_attente IS NULL) = (courriel_en_attente_le IS NULL));
ALTER TABLE usagers ADD CONSTRAINT usagers_courriel_en_attente_differente
  CHECK (courriel_en_attente IS NULL OR courriel_en_attente <> courriel);

ALTER TABLE jetons DROP CONSTRAINT jetons_type_jeton_check;
ALTER TABLE jetons ADD CONSTRAINT jetons_type_jeton_check
  CHECK (type_jeton IN ('reinitialisation', 'verification', 'changement-adresse', 'retablissement-adresse'));
ALTER TABLE jetons ADD COLUMN courriel_a_retablir text;
ALTER TABLE jetons ADD CONSTRAINT jetons_courriel_a_retablir
  CHECK ((type_jeton = 'retablissement-adresse') = (courriel_a_retablir IS NOT NULL));
CREATE INDEX jetons_courriel_a_retablir_idx ON jetons (courriel_a_retablir) WHERE courriel_a_retablir IS NOT NULL;

ALTER TABLE courriels DROP CONSTRAINT courriels_modele_check;
ALTER TABLE courriels ADD CONSTRAINT courriels_modele_check
  CHECK (modele IN ('verification', 'reinitialisation', 'mot-de-passe-modifie', 'moderation', 'changement-adresse',
    'adresse-modifiee', 'adresse-retablie'));
ALTER TABLE courriels ADD COLUMN destinataire text;
ALTER TABLE courriels ADD CONSTRAINT courriels_destinataire_avis
  CHECK (destinataire IS NULL OR modele IN ('adresse-modifiee', 'adresse-retablie'));
-- L'ancienne adresse reste réservée tant que son avis attend l'envoi : recherche par adresse.
CREATE INDEX courriels_destinataire_idx ON courriels (destinataire) WHERE destinataire IS NOT NULL;
