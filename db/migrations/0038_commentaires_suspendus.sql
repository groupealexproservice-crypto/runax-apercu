-- 0038 · Commentaires suspendus (SEC-P0-B).
--
-- Une sauvegarde ne dit pas quels commentaires ont été supprimés après elle. Dans une copie restaurée, tous sont donc
-- suspendus, sans être effacés : seul leur auteur les lit encore, et l'équipe sous un signalement ouvert. Leur auteur les
-- remet tous, ou les efface tous.
-- Vide pour tous les commentaires en place : rien ne change pour eux.

ALTER TABLE commentaires ADD COLUMN suspendu_le timestamptz;
