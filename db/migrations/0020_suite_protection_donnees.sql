-- 0020 · Suite de la protection des données : ce que la migration 0019 avait laissé en place.
--
-- - Données de santé gardées sans accord : la 0019 a créé l'accord « recuperation » sans retirer ce qui avait été gardé
--   avant lui. Sans accord actif de la personne, ses bilans de récupération, ses alertes de santé et les messages
--   automatiques qui les citent sont effacés, comme au retrait de l'accord (lib/serveur/consentements.ts). Les codes sont
--   ceux de CODES_ALERTE_SANTE (lib/domain/pilotage.ts).
-- - Challenges réservés à un club : quitter le club y laissait l'inscription. Celle d'une personne qui n'est pas membre
--   du club est retirée.
--
-- Suppression définitive : en production, la sauvegarde chiffrée vient avant toute migration (docs/mise-en-ligne.md).

DELETE FROM messages_coach m
WHERE m.alerte_code IN ('mots-cles', 'fatigue-elevee', 'sommeil-bas', 'surcharge-combinee', 'fatigue-persistante')
  AND NOT EXISTS (
    SELECT 1 FROM consentements c
    WHERE c.usager_id = m.athlete_id AND c.type_consentement = 'recuperation' AND c.retire_le IS NULL
  );

DELETE FROM alertes_suivi a
WHERE a.code IN ('mots-cles', 'fatigue-elevee', 'sommeil-bas', 'surcharge-combinee', 'fatigue-persistante')
  AND NOT EXISTS (
    SELECT 1 FROM consentements c
    WHERE c.usager_id = a.athlete_id AND c.type_consentement = 'recuperation' AND c.retire_le IS NULL
  );

DELETE FROM bilans_recuperation b
WHERE NOT EXISTS (
  SELECT 1 FROM consentements c
  WHERE c.usager_id = b.athlete_id AND c.type_consentement = 'recuperation' AND c.retire_le IS NULL
);

DELETE FROM challenge_participants p
USING challenges h
WHERE h.id = p.challenge_id
  AND h.club_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM club_membres m WHERE m.club_id = h.club_id AND m.usager_id = p.usager_id);
