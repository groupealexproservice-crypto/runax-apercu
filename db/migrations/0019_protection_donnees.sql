-- 0019 · Protection des données : clubs, challenges et événements dans le circuit de modération commun, accord exprès
-- pour les bilans de récupération, messages automatiques marqués, journal des fils lus ou écrits par l'équipe, index.
--
-- - consentements : nouveau type « recuperation ». Sans cet accord, aucun bilan de récupération n'est gardé et aucune
--   alerte de santé n'est calculée (lib/domain/consentements.ts).
-- - Un seul système de signalement : les signalements de signalements_social (clubs, challenges, événements) sont
--   copiés dans signalements, qui accepte maintenant six cibles. La date de fermeture n'était pas gardée : un
--   signalement déjà fermé reçoit sa date de création, comme dans la migration 0004. Une cible disparue est marquée
--   cible_supprimee. Puis signalements_social est supprimée.
-- - decisions_moderation vise aussi un club, un challenge ou un événement : comme un profil, sans sortie.
-- - messages_coach.alerte_code : code de l'alerte d'où vient un message automatique, null pour un message écrit. Les
--   anciens messages automatiques sont retrouvés par leur fil, leur auteur (le coach), leur instant (celui de la
--   validation de l'alerte) et leur texte exact (lib/serveur/pilotage.ts, deciderAlerte).
-- - Journal d'audit : lecture et écriture d'un fil athlète et coach par l'équipe (fil.lire, fil.ecrire) ; cibles club,
--   challenge, evenement et fil.
-- - Index sur les colonnes lues par personne (suppression de compte, export, poste de pilotage) et par date
--   (durées de conservation).

ALTER TABLE consentements DROP CONSTRAINT consentements_type_consentement_check;
ALTER TABLE consentements ADD CONSTRAINT consentements_type_consentement_check
  CHECK (type_consentement IN ('sante', 'avertissement-coaching', 'recuperation'));

-- Signalements : six cibles.
ALTER TABLE signalements DROP CONSTRAINT signalements_cible_type_check;
ALTER TABLE signalements ADD CONSTRAINT signalements_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'club', 'challenge', 'evenement'));

INSERT INTO signalements (
  id, signale_par_id, cible_type, cible_id, sortie_id, motif, precision_saisie, cree_le, statut, cible_supprimee,
  ferme_le
)
SELECT
  s.id,
  s.signale_par_id,
  s.cible_type,
  s.cible_id,
  NULL,
  s.motif,
  s.precision,
  s.cree_le,
  s.statut,
  NOT EXISTS (
    SELECT 1 FROM clubs c WHERE s.cible_type = 'club' AND c.id = s.cible_id
    UNION ALL
    SELECT 1 FROM challenges ch WHERE s.cible_type = 'challenge' AND ch.id = s.cible_id
    UNION ALL
    SELECT 1 FROM evenements_sportifs e WHERE s.cible_type = 'evenement' AND e.id = s.cible_id
  ),
  CASE WHEN s.statut = 'ouvert' THEN NULL ELSE s.cree_le END
FROM signalements_social s
ORDER BY s.ordre
ON CONFLICT (id) DO NOTHING;

DROP TABLE signalements_social;

-- Décisions : un club, un challenge ou un événement, sans sortie.
ALTER TABLE decisions_moderation DROP CONSTRAINT decisions_moderation_cible_type_check;
ALTER TABLE decisions_moderation ADD CONSTRAINT decisions_moderation_cible_type_check
  CHECK (cible_type IN ('sortie', 'commentaire', 'membre', 'club', 'challenge', 'evenement'));
ALTER TABLE decisions_moderation DROP CONSTRAINT decisions_sortie_selon_cible;
ALTER TABLE decisions_moderation ADD CONSTRAINT decisions_sortie_selon_cible
  CHECK ((cible_type IN ('sortie', 'commentaire')) = (sortie_id IS NOT NULL));

-- Messages automatiques.
ALTER TABLE messages_coach ADD COLUMN alerte_code text;
ALTER TABLE messages_coach ADD CONSTRAINT messages_coach_alerte_code_check CHECK (
  alerte_code IS NULL OR alerte_code IN (
    'charge-hausse',
    'rpe-eleve',
    'rpe-consecutif',
    'silence',
    'mots-cles',
    'fatigue-elevee',
    'sommeil-bas',
    'surcharge-combinee',
    'fatigue-persistante'
  )
);
UPDATE messages_coach m
SET alerte_code = a.code
FROM alertes_suivi a
WHERE a.athlete_id = m.athlete_id
  AND a.statut IN ('validee', 'validee_envoyee')
  AND a.decidee_le = m.cree_le
  AND m.auteur_id = m.coach_id
  AND m.texte = a.detail || ' Le coach confirme l’alerte. Le programme n’est pas modifié.';

-- Journal d'audit.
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
    'profil.moderer',
    'trace.lire',
    'fil.lire',
    'fil.ecrire'
  )
);
ALTER TABLE evenements_audit DROP CONSTRAINT evenements_audit_cible_type_check;
ALTER TABLE evenements_audit ADD CONSTRAINT evenements_audit_cible_type_check CHECK (
  cible_type IN (
    'sortie',
    'commentaire',
    'membre',
    'compte',
    'affectation',
    'decision',
    'avis',
    'club',
    'challenge',
    'evenement',
    'fil'
  )
);

-- Index.
CREATE INDEX clubs_createur_idx ON clubs (createur_id);
CREATE INDEX club_membres_usager_idx ON club_membres (usager_id);
CREATE INDEX challenges_club_idx ON challenges (club_id) WHERE club_id IS NOT NULL;
CREATE INDEX challenges_createur_idx ON challenges (createur_id);
CREATE INDEX challenge_participants_usager_idx ON challenge_participants (usager_id);
CREATE INDEX evenements_sportifs_createur_idx ON evenements_sportifs (createur_id);
CREATE INDEX evenement_participants_usager_idx ON evenement_participants (usager_id);
CREATE INDEX messages_coach_coach_idx ON messages_coach (coach_id);
CREATE INDEX messages_coach_auteur_idx ON messages_coach (auteur_id);
CREATE INDEX messages_coach_recents_idx ON messages_coach (cree_le DESC, ordre DESC);
CREATE INDEX syntheses_hebdo_calcul_idx ON syntheses_hebdo (calcule_le);
CREATE INDEX alertes_suivi_athlete_idx ON alertes_suivi (athlete_id);
CREATE INDEX alertes_suivi_detection_idx ON alertes_suivi (detectee_le);
CREATE INDEX rappels_envoyes_usager_idx ON rappels_envoyes (usager_id, cree_le DESC);
CREATE INDEX evenements_paiement_recu_idx ON evenements_paiement (recu_le);
