-- 0006 · Avis aux personnes touchées par un incident de confidentialité (outil de l'équipe).
--
-- - avis_incidents : le texte d'un avis, écrit une fois par l'équipe en français et en anglais, en six rubriques
--   (lib/domain/avis-incident.ts). Il est gardé en json (et non jsonb) : le texte et l'ordre des rubriques restent tels
--   quels, comme dans le fichier. Il ne contient aucun renseignement sur une personne.
-- - Les comptes à aviser : tous, ou ceux que l'équipe a choisis. La liste des comptes choisis ne sert que le temps de
--   la préparation : elle est vidée à l'envoi, quand chaque compte avisé a son message dans la file.
-- - Une version jamais envoyée est retirée 7 jours après sa préparation ; un avis envoyé, 60 jours après l'envoi
--   (lib/domain/conservation.ts). Ses messages partent avec lui.
-- - Courriels : modèle « avis-incident », le seul qui renvoie à un avis (avis_id). Le message ne garde pas le texte :
--   il est composé à l'envoi, dans la langue du compte, à partir de l'avis.
-- - Journal d'audit : envoi d'un avis par l'équipe ; nouvelle cible « avis ».

CREATE TABLE avis_incidents (
  id text PRIMARY KEY,
  ordre bigint GENERATED ALWAYS AS IDENTITY,
  cree_le timestamptz NOT NULL,
  statut text NOT NULL CHECK (statut IN ('brouillon', 'envoye')),
  cible text NOT NULL CHECK (cible IN ('tous', 'choisis')),
  destinataires text[] NOT NULL DEFAULT '{}',
  contenu json NOT NULL CHECK (json_typeof(contenu) = 'object'),
  envoye_le timestamptz,
  nombre integer CHECK (nombre >= 0),
  CONSTRAINT avis_incidents_envoi_coherent CHECK (
    (statut = 'envoye') = (envoye_le IS NOT NULL) AND (statut = 'envoye') = (nombre IS NOT NULL)
  ),
  CONSTRAINT avis_incidents_envoi_apres_creation CHECK (envoye_le IS NULL OR envoye_le >= cree_le),
  -- Des comptes choisis seulement pour une version à envoyer à certains comptes ; aucun une fois l'avis envoyé.
  CONSTRAINT avis_incidents_destinataires_coherents CHECK (
    (statut = 'brouillon' AND cible = 'choisis') = (cardinality(destinataires) > 0)
    AND array_position(destinataires, NULL) IS NULL
  )
);
CREATE INDEX avis_incidents_recents_idx ON avis_incidents (cree_le DESC, ordre DESC);

ALTER TABLE courriels DROP CONSTRAINT courriels_modele_check;
ALTER TABLE courriels ADD CONSTRAINT courriels_modele_check
  CHECK (modele IN ('verification', 'reinitialisation', 'mot-de-passe-modifie', 'moderation', 'changement-adresse',
    'adresse-modifiee', 'adresse-retablie', 'avis-incident'));
ALTER TABLE courriels ADD COLUMN avis_id text REFERENCES avis_incidents (id) ON DELETE CASCADE;
ALTER TABLE courriels ADD CONSTRAINT courriels_avis_incident CHECK ((modele = 'avis-incident') = (avis_id IS NOT NULL));
-- Suivi de l'envoi d'un avis et retrait de ses messages avec lui.
CREATE INDEX courriels_avis_id_idx ON courriels (avis_id) WHERE avis_id IS NOT NULL;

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
    'avis.envoyer'
  )
);
ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_cible_type_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'compte', 'affectation', 'decision', 'avis'));
