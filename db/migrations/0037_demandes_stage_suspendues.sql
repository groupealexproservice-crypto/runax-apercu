-- 0037 · Demandes de stage suspendues (SEC-P0-B).
--
-- Une sauvegarde ne dit pas qui a retiré sa demande après elle. Dans une copie restaurée, toutes sont donc suspendues, sans
-- être effacées : l'équipe ne les lit plus et ne les compte plus ; la personne refait la sienne, ou la retire.
-- Vide pour toutes les demandes en place : rien ne change pour elles.

ALTER TABLE stage_interets ADD COLUMN suspendue_le timestamptz;
