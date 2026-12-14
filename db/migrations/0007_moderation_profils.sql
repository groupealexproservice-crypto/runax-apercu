-- 0007 · Suite donnée à un profil signalé : pseudo remplacé, présentation retirée.
--
-- - decisions_moderation vise aussi un profil (cible « membre », cible_id = auteur_id) : la décision ne porte alors
--   sur aucune sortie (sortie_id nul). Elle cite une règle et une explication et se conteste comme les autres.
-- - Mesures sur un profil, une au moins : remplacer le pseudo par un pseudo neutre attribué par le serveur
--   (pseudo_attribue), retirer la présentation. Le pseudo retiré (ancien_pseudo) est gardé tant que la décision est en
--   vigueur, pour que personne ne le reprenne ; la présentation retirée (ancienne_presentation), le temps de la
--   contestation : 6 mois sans contestation, ou jusqu'à la réponse de l'équipe (lib/domain/conservation.ts).
-- - Un profil peut porter plusieurs décisions en vigueur (par exemple une présentation retirée, puis un nouveau pseudo
--   remplacé) : l'index « une décision en vigueur par contenu » ne s'applique plus qu'aux sorties et aux commentaires.
-- - Journal d'audit : mesure prise sur un profil par l'équipe.

ALTER TABLE decisions_moderation DROP CONSTRAINT decisions_moderation_cible_type_check;
ALTER TABLE decisions_moderation ADD CONSTRAINT decisions_moderation_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre'));
ALTER TABLE decisions_moderation ALTER COLUMN sortie_id DROP NOT NULL;

-- Les décisions déjà prises visent une sortie ou un commentaire : aucune mesure de profil.
ALTER TABLE decisions_moderation
  ADD COLUMN pseudo_remplace boolean NOT NULL DEFAULT false,
  ADD COLUMN ancien_pseudo text NOT NULL DEFAULT '',
  ADD COLUMN pseudo_attribue text NOT NULL DEFAULT '',
  ADD COLUMN presentation_retiree boolean NOT NULL DEFAULT false,
  ADD COLUMN ancienne_presentation text NOT NULL DEFAULT '';
-- L'application écrit toujours ces colonnes : sans valeur par défaut, un oubli est refusé au lieu d'être complété.
ALTER TABLE decisions_moderation
  ALTER COLUMN pseudo_remplace DROP DEFAULT,
  ALTER COLUMN ancien_pseudo DROP DEFAULT,
  ALTER COLUMN pseudo_attribue DROP DEFAULT,
  ALTER COLUMN presentation_retiree DROP DEFAULT,
  ALTER COLUMN ancienne_presentation DROP DEFAULT;

ALTER TABLE decisions_moderation
  -- Une sortie ou un commentaire est rattaché à sa sortie ; un profil, à aucune.
  ADD CONSTRAINT decisions_sortie_selon_cible CHECK ((cible_type = 'membre') = (sortie_id IS NULL)),
  -- Le profil visé est celui de l'auteur de la décision : la personne qui la lit et peut la contester.
  ADD CONSTRAINT decisions_profil_de_l_auteur CHECK (cible_type <> 'membre' OR cible_id = auteur_id),
  -- Une décision sur un profil prend au moins une mesure ; une décision sur un contenu n'en prend aucune.
  ADD CONSTRAINT decisions_mesures_de_profil CHECK ((cible_type = 'membre') = (pseudo_remplace OR presentation_retiree)),
  -- Un pseudo remplacé a toujours son pseudo attribué ; sans remplacement, ni pseudo attribué ni pseudo retiré.
  ADD CONSTRAINT decisions_pseudo_coherent CHECK (
    pseudo_remplace = (pseudo_attribue <> '') AND (pseudo_remplace OR ancien_pseudo = '')
  ),
  -- Le pseudo retiré reste connu tant que la décision est en vigueur : c'est lui qu'on ne laisse pas reprendre.
  ADD CONSTRAINT decisions_pseudo_garde_en_vigueur CHECK (
    NOT pseudo_remplace OR etat <> 'en-vigueur' OR ancien_pseudo <> ''
  ),
  -- Sans présentation retirée, aucun texte de présentation n'est gardé.
  ADD CONSTRAINT decisions_presentation_coherente CHECK (presentation_retiree OR ancienne_presentation = '');

DROP INDEX decisions_une_en_vigueur_par_cible;
CREATE UNIQUE INDEX decisions_une_en_vigueur_par_cible
  ON decisions_moderation (cible_type, cible_id)
  WHERE etat = 'en-vigueur' AND cible_type <> 'membre';
-- Vérifié à chaque choix de pseudo (inscription, Mon espace › Profil) : seulement les pseudos retirés en vigueur.
CREATE INDEX decisions_pseudos_retires_idx ON decisions_moderation (ordre) WHERE pseudo_remplace AND etat = 'en-vigueur';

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
    'contestation.rejeter',
    'avis.envoyer',
    'profil.moderer'
  )
);
