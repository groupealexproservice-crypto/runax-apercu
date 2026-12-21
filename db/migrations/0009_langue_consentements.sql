-- 0009 · Langue du texte lu avec chaque accord particulier (interface en anglais, 13e partie).
--
-- - consentements.langue : langue du texte présenté et accepté, celle de la page où l'accord a été donné (« fr » ou
--   « en »). Chaque texte existe dans les deux langues sous une même version (lib/domain/consentements.ts) : la version
--   et la langue désignent ensemble le texte exact qui a été lu (preuve de l'accord, RGPD article 7.1).
-- - Avant cette migration, seul le texte français était présenté : les lignes existantes reçoivent « fr ». Le défaut est
--   retiré ensuite, pour que tout nouvel accord fournisse sa langue.

ALTER TABLE consentements ADD COLUMN langue text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en'));
ALTER TABLE consentements ALTER COLUMN langue DROP DEFAULT;
