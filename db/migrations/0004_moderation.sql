-- 0004 · Modération motivée (conformité, C2) : décision de retrait avec exposé des motifs pour l'auteur, contestation,
-- date de fermeture des signalements et courriel d'avis à l'auteur.
--
-- - signalements.ferme_le : instant où l'équipe a fermé le signalement (contenu retiré ou examen sans retrait) ; null
--   tant qu'il est ouvert. Les signalements déjà fermés reçoivent leur date de création, faute de mieux : la vraie date
--   n'a pas été gardée avant cette migration.
-- - decisions_moderation : une ligne par retrait d'une sortie ou d'un commentaire. Elle porte la règle enfreinte et
--   l'explication écrite pour l'auteur (lib/domain/moderation.ts), puis la contestation éventuelle de l'auteur et la
--   réponse de l'équipe. Le nom de la personne de l'équipe n'y figure pas : le journal d'audit garde qui a agi. Le
--   signalement d'origine est une simple référence, sans clé étrangère : la décision reste lisible par l'auteur si la
--   personne qui a signalé supprime son compte. La décision disparaît avec le compte de l'auteur.
-- - Journal d'audit : contestation déposée par l'auteur, acceptée ou rejetée par l'équipe ; nouvelle cible « decision ».
-- - Courriels : modèle « moderation », avis sans détail qui renvoie à Mon espace.

ALTER TABLE signalements ADD COLUMN ferme_le timestamptz;
UPDATE signalements SET ferme_le = cree_le WHERE statut <> 'ouvert';
ALTER TABLE signalements ADD CONSTRAINT signalements_ferme_si_traite CHECK ((statut = 'ouvert') = (ferme_le IS NULL));
ALTER TABLE signalements ADD CONSTRAINT signalements_fermeture_apres_creation
  CHECK (ferme_le IS NULL OR ferme_le >= cree_le);

CREATE TABLE decisions_moderation (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  signalement_id text,
  cible_type text NOT NULL CHECK (cible_type IN ('sortie', 'commentaire')),
  cible_id text NOT NULL,
  sortie_id text NOT NULL,
  auteur_id text NOT NULL REFERENCES usagers (id) ON DELETE CASCADE,
  regle text NOT NULL CHECK (regle IN ('respect', 'harcelement', 'vie-privee', 'spam', 'securite', 'illegal')),
  explication text NOT NULL CHECK (explication <> ''),
  decide_le timestamptz NOT NULL,
  etat text NOT NULL CHECK (etat IN ('en-vigueur', 'levee')),
  levee_le timestamptz,
  contestation text NOT NULL CHECK (contestation IN ('aucune', 'ouverte', 'acceptee', 'rejetee')),
  contestation_texte text NOT NULL,
  conteste_le timestamptz,
  reponse text NOT NULL,
  repondu_le timestamptz,
  CONSTRAINT decisions_sortie_de_la_cible CHECK (cible_type <> 'sortie' OR sortie_id = cible_id),
  CONSTRAINT decisions_levee_datee CHECK ((etat = 'levee') = (levee_le IS NOT NULL)),
  CONSTRAINT decisions_levee_apres_decision CHECK (levee_le IS NULL OR levee_le >= decide_le),
  CONSTRAINT decisions_contestation_coherente CHECK (
    (contestation = 'aucune') = (conteste_le IS NULL) AND (contestation = 'aucune') = (contestation_texte = '')
  ),
  CONSTRAINT decisions_contestation_apres_decision CHECK (conteste_le IS NULL OR conteste_le >= decide_le),
  CONSTRAINT decisions_reponse_coherente CHECK (
    (contestation IN ('acceptee', 'rejetee')) = (repondu_le IS NOT NULL)
    AND (contestation IN ('acceptee', 'rejetee')) = (reponse <> '')
  ),
  CONSTRAINT decisions_reponse_apres_contestation CHECK (repondu_le IS NULL OR repondu_le >= conteste_le),
  CONSTRAINT decisions_acceptee_levee CHECK (contestation <> 'acceptee' OR etat = 'levee')
);
CREATE INDEX decisions_moderation_auteur_idx ON decisions_moderation (auteur_id, ordre);
-- Un contenu n'est masqué que par une décision à la fois.
CREATE UNIQUE INDEX decisions_une_en_vigueur_par_cible
  ON decisions_moderation (cible_type, cible_id)
  WHERE etat = 'en-vigueur';
CREATE INDEX decisions_contestations_ouvertes_idx ON decisions_moderation (conteste_le) WHERE contestation = 'ouverte';

ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_action_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_action_check CHECK (
  action IN (
    'contenu.masquer',
    'contenu.retablir',
    'signalement.classer',
    'compte.supprimer',
    'coach.accorder',
    'coach.retirer',
    'affectation.proposer',
    'affectation.terminer',
    'decision.contester',
    'contestation.accepter',
    'contestation.rejeter'
  )
);
ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_cible_type_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'compte', 'affectation', 'decision'));

ALTER TABLE courriels DROP CONSTRAINT courriels_modele_check;
ALTER TABLE courriels ADD CONSTRAINT courriels_modele_check
  CHECK (modele IN ('verification', 'reinitialisation', 'mot-de-passe-modifie', 'moderation'));
