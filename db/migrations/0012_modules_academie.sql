-- 0012 · Modules d'académie lus, sur le profil du coureur.
-- Chaîne d'identifiants séparés par un espace. Vide pour les profils déjà présents.
ALTER TABLE profils_coureur ADD COLUMN modules_termines text NOT NULL DEFAULT '';
