-- 0036 · Journal numéroté des révocations (SEC-P0-B) : retraits d'accord, fins de suivi, partages repris, comptes
-- supprimés, et battements qui datent le journal.
--
-- - Aucune donnée de santé, aucun nom, aucun courriel : le compte et l'objet sont des empreintes sous clé, que la base
--   seule ne permet pas de relier à une personne.
-- - `numero` se suit sans trou : il est donné dans la transaction du retrait, et l'unicité départage deux retraits
--   simultanés. `precedente` lie chaque ligne à celle d'avant ; `empreinte` est calculée sous clé.
-- - `fin_lot` : dernier numéro de la même transaction, qui peut révoquer plusieurs choses d'un coup.
-- - `temoin_le` : quand la ligne a été écrite hors de la base. Vide tant que le témoin ne l'a pas reçue.
-- - Aucune clé étrangère : la ligne reste après la suppression du compte, c'est son rôle.

CREATE TABLE revocations (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  numero integer NOT NULL UNIQUE CHECK (numero >= 1),
  type text NOT NULL CHECK (type IN ('ouverture', 'battement', 'sante', 'recuperation', 'suivi', 'partage', 'sortie', 'compte')),
  compte text NOT NULL,
  objet text NOT NULL,
  le timestamptz NOT NULL,
  precedente text NOT NULL,
  empreinte text NOT NULL,
  fin_lot integer NOT NULL,
  temoin_le timestamptz,
  CONSTRAINT revocations_fin_lot_check CHECK (fin_lot >= numero)
);
