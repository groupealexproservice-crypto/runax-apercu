-- 0008 · Limitation des tentatives partagée entre les instances de l'application.
--
-- - Une ligne par tentative permise (connexion, inscription, liens envoyés par courriel, signalements, commentaires…) :
--   l'empreinte SHA-256 de la clé et l'heure. Ni l'adresse IP ni le courriel ne sont gardés en clair. La règle (un
--   nombre maximal de tentatives dans une fenêtre glissante d'une heure au plus) est dans lib/serveur/limitation.ts ; un
--   verrou consultatif par clé, pris dans la transaction, rend le compte exact quand une rafale arrive sur plusieurs
--   instances à la fois.
-- - Table non journalisée (UNLOGGED) : ces lignes ne servent qu'une heure. Après un arrêt brutal du serveur de base de
--   données, PostgreSQL la vide, ce qui remet seulement les compteurs à zéro. Les sauvegardes n'en copient pas le
--   contenu (pg_dump --no-unlogged-table-data, lib/serveur/sauvegarde/postgres.ts).
-- - Les tâches planifiées effacent les tentatives de plus d'une heure (lib/serveur/taches.ts).

CREATE UNLOGGED TABLE limitation_tentatives (
  cle text NOT NULL CHECK (cle ~ '^[0-9a-f]{64}$'),
  horodatage timestamptz NOT NULL
);
CREATE INDEX limitation_tentatives_cle_idx ON limitation_tentatives (cle, horodatage);
CREATE INDEX limitation_tentatives_horodatage_idx ON limitation_tentatives (horodatage);
