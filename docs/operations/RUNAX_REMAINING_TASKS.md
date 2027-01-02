# RUNAX — Tâches restantes

Relevé : 2 janvier 2027. Chaque tâche porte les champs exigés. États autorisés seulement.

## P0-DOC-01 — Tableau de commande

| Champ                 | Valeur                                                                        |
| --------------------- | ----------------------------------------------------------------------------- |
| Identifiant           | P0-DOC-01                                                                     |
| Priorité              | P0                                                                            |
| Responsable           | GROK-00 / GROK-01                                                             |
| Description           | Publier les 14 documents P0 à partir de l’inventaire                          |
| État                  | Développé                                                                     |
| Dépendances           | Inventaire lecture seule                                                      |
| Branche               | `grok/runax-master-finalization-production`                                   |
| Commit exact          | `030b52041baecc65b7bba2fd1509f75c8343526f`                                    |
| Résultat des tests    | Compose réussi. Qualité en échec : test de date préexistant, voir P0-CI-01    |
| Preuve de livraison   | [PR #80](https://github.com/groupealexproservice-crypto/runax-apercu/pull/80) |
| Critère de validation | 14 fichiers, faits sourcés, aucun code applicatif modifié                     |
| Prochaine action      | Attendre la relecture du propriétaire ; ne pas fusionner                      |

## P0-CI-01 — Échec de date au 1er du mois

| Champ                 | Valeur                                                                                                                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identifiant           | P0-CI-01                                                                                                                                                                                                       |
| Priorité              | P0                                                                                                                                                                                                             |
| Responsable           | GROK-26 non lancé ; correction hors P0 documentaire                                                                                                                                                            |
| Description           | `tests/unit/pages-academie.test.ts` attend `\d+` alors que le 1er du mois s’écrit `1er`                                                                                                                        |
| État                  | Bloqué par une dépendance externe                                                                                                                                                                              |
| Dépendances           | Accord pour modifier un test ; P0 interdit le code applicatif                                                                                                                                                  |
| Branche               | `feature/claude-runax-candidat-2027` et la PR #80                                                                                                                                                              |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53` ; tête P0 `030b52041baecc65b7bba2fd1509f75c8343526f`                                                                                                           |
| Résultat des tests    | Reproduit localement le 1er janvier 2027, 23 h 12 HNE : 1 échec, 8 réussites. CI qualité [164891630788](https://github.com/groupealexproservice-crypto/runax-apercu/actions/runs/53245869567/job/164891630788) |
| Preuve de livraison   | reçu : `Vous avez commencé cet essai le 1er janvier 2027`                                                                                                                                                      |
| Critère de validation | L’assertion accepte `1er` sans affaiblir le reste du test                                                                                                                                                      |
| Prochaine action      | Décision du propriétaire : autoriser un correctif de test hors de ce lot documentaire                                                                                                                          |

## P1-SEC-A — Fermer SEC-P0-A

| Champ                 | Valeur                                                                     |
| --------------------- | -------------------------------------------------------------------------- |
| Identifiant           | P1-SEC-A                                                                   |
| Priorité              | P0                                                                         |
| Responsable           | Claude SEC2 ; GROK-02 non lancé                                            |
| Description           | Rejouer le passage complet et les réponses de formulaires sur le SHA final |
| État                  | Testé                                                                      |
| Dépendances           | SHA commun de release                                                      |
| Branche               | `feature/claude-runax-candidat-2027`                                       |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                 |
| Résultat des tests    | CI 4/4 ; passage complet sur ce SHA **à vérifier**                         |
| Preuve de livraison   | `docs/securite/acces-autrui.md`                                            |
| Critère de validation | Passage complet vert, relecture indépendante                               |
| Prochaine action      | Cession ou confirmation de la réservation SEC2, puis rejeu                 |

## P1-SEC-B — Activer SEC-P0-B

| Champ                 | Valeur                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| Identifiant           | P1-SEC-B                                                                     |
| Priorité              | P0                                                                           |
| Responsable           | Propriétaire ; GROK-03 non lancé                                             |
| Description           | Support hors hébergeur, deux gardiens, durée de garde, activation du journal |
| État                  | Bloqué par une dépendance externe                                            |
| Dépendances           | Décisions propriétaire, hébergeur                                            |
| Branche               | `feature/claude-runax-candidat-2027`                                         |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                   |
| Résultat des tests    | Journal testé, non activé                                                    |
| Preuve de livraison   | `docs/operations/sec-p0b-journal-revocations.md`                             |
| Critère de validation | Restauration fermée démontrée                                                |
| Prochaine action      | Nommer les gardiens et le support                                            |

## P2-REL-01 — SHA commun de release

| Champ                 | Valeur                                                                          |
| --------------------- | ------------------------------------------------------------------------------- |
| Identifiant           | P2-REL-01                                                                       |
| Priorité              | P0                                                                              |
| Responsable           | GROK-06 non lancé ; coordination Claude / Codex / Dot                           |
| Description           | Raccorder `d6f39b32` et `2388b009` sur une branche indépendante, sans fusion    |
| État                  | À faire                                                                         |
| Dépendances           | P0-DOC-01 ; cession des chevauchements PR #75                                   |
| Branche               | à créer après P0, hors `codex/*` et hors branches d’autres agents               |
| Commit exact          | bases `40e88079`, `d6f39b32`, `2388b009`                                        |
| Résultat des tests    | 4/4 sur chaque tête actuelle ; raccord **non fait**                             |
| Preuve de livraison   | PR #79 ; branche `codex/runax-web-bureau-01`                                    |
| Critère de validation | Un SHA, CI 4/4, fichiers Codex conservés, délai PostgreSQL 45 min déjà autorisé |
| Prochaine action      | Vague 1, chantier intégration, périmètre disjoint                               |

## P2-UI-01 — Version ordinateur hors réservations

| Champ                 | Valeur                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| Identifiant           | P2-UI-01                                                                                          |
| Priorité              | P1                                                                                                |
| Responsable           | GROK-04 non lancé                                                                                 |
| Description           | Poursuivre le bureau sur les écrans non réservés, sans toucher Aujourd’hui Codex ni PUBLIC Claude |
| État                  | À faire                                                                                           |
| Dépendances           | P2-REL-01 ou accord de fichiers                                                                   |
| Branche               | à créer                                                                                           |
| Commit exact          | départ `40e88079` ou SHA commun                                                                   |
| Résultat des tests    | PR #75 : qualité et Compose succès ; parcours et PostgreSQL annulés sur `cd7b186d`                |
| Preuve de livraison   | [PR 75](https://github.com/groupealexproservice-crypto/runax-apercu/pull/75)                      |
| Critère de validation | CI 4/4, 1024–1920 px, mobile 320/390 conservé                                                     |
| Prochaine action      | Reprendre seulement après carte de fichiers non chevauchante                                      |

## P4-SCI-01 — Départager la récupération

| Champ                 | Valeur                                                                            |
| --------------------- | --------------------------------------------------------------------------------- |
| Identifiant           | P4-SCI-01                                                                         |
| Priorité              | P1                                                                                |
| Responsable           | GROK-19 non lancé                                                                 |
| Description           | Documenter et faire trancher 45 vs 67 par une personne qualifiée                  |
| État                  | Testé                                                                             |
| Dépendances           | Relecture santé / sciences du sport                                               |
| Branche               | `cursor/phase2-audit-8-moteurs-841a` (historique) ; candidat `40e88079`           |
| Commit exact          | `a2958a1ed686583e6bab317457927dd79974b190`                                        |
| Résultat des tests    | CI 4/4 de la PR #43 ; pas une validation scientifique                             |
| Preuve de livraison   | `docs/operations/etat-phase2-audit-8-moteurs.md`                                  |
| Critère de validation | Source canonique choisie par écrit, sans privilégier le chiffre le plus favorable |
| Prochaine action      | Mandater la relecture                                                             |

## P5-INT-01 — Intégrations sportives

| Champ                 | Valeur                                                                   |
| --------------------- | ------------------------------------------------------------------------ |
| Identifiant           | P5-INT-01                                                                |
| Priorité              | P2                                                                       |
| Responsable           | GROK-21 non lancé                                                        |
| Description           | Garder l’import fichier ; n’ouvrir aucun fournisseur réel                |
| État                  | Bloqué par une dépendance externe                                        |
| Dépendances           | Accords fabricants, clés hors dépôt                                      |
| Branche               | `feature/claude-runax-candidat-2027`                                     |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                               |
| Résultat des tests    | `connecteurs.spec.ts` ; connecteur d’essai seulement                     |
| Preuve de livraison   | `docs/operations/integrations-readiness-2027.md`                         |
| Critère de validation | INT-01 à INT-10, aucun badge « connecté » sans preuve                    |
| Prochaine action      | Décision propriétaire sur le premier fabricant, sans créer de compte ici |

## P6-PAY-01 — Paiements fermés

| Champ                 | Valeur                                                 |
| --------------------- | ------------------------------------------------------ |
| Identifiant           | P6-PAY-01                                              |
| Priorité              | P0                                                     |
| Responsable           | GROK-22 non lancé ; propriétaire pour toute activation |
| Description           | Maintenir les quatre drapeaux à `false`                |
| État                  | Validé                                                 |
| Dépendances           | Décision commerciale écrite                            |
| Branche               | `feature/claude-runax-candidat-2027`                   |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`             |
| Résultat des tests    | `tests/unit/verrou-shopify.test.ts`                    |
| Preuve de livraison   | `.env.example`, `compose.yml`                          |
| Critère de validation | Drapeaux `false` ; checkout `activation-interdite`     |
| Prochaine action      | Aucune activation en P0                                |

## P6-OFFRE-01 — Grille d’abonnements cibles

| Champ                 | Valeur                                                             |
| --------------------- | ------------------------------------------------------------------ |
| Identifiant           | P6-OFFRE-01                                                        |
| Priorité              | P2                                                                 |
| Responsable           | Propriétaire ; GROK-22 non lancé                                   |
| Description           | Décider si FREE, PLUS et PERFORMANCE deviennent des offres réelles |
| État                  | À faire                                                            |
| Dépendances           | Décision commerciale ; P6-PAY-01                                   |
| Branche               | `feature/claude-runax-candidat-2027`                               |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                         |
| Résultat des tests    | Code actuel : un seul prix 3500 cents HT                           |
| Preuve de livraison   | `lib/domain/taxes.ts`, `docs/directive-internationale.md` C10      |
| Critère de validation | Grille écrite, taxes, aucun paiement ouvert avant accord           |
| Prochaine action      | Décision propriétaire                                              |

## P7-MOB-01 — Mobile

| Champ                 | Valeur                                                          |
| --------------------- | --------------------------------------------------------------- |
| Identifiant           | P7-MOB-01                                                       |
| Priorité              | P3                                                              |
| Responsable           | GROK-24 non lancé                                               |
| Description           | Conserver le web mobile ; ne pas rouvrir le natif sans décision |
| État                  | À faire                                                         |
| Dépendances           | Décision propriétaire                                           |
| Branche               | aucune branche `codex/runax-mobile-natif-01` au relevé          |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                      |
| Résultat des tests    | `petits-ecrans.spec.ts`, `pwa.spec.ts`                          |
| Preuve de livraison   | registre #46, commentaire 8259194246                            |
| Critère de validation | Non-régression 320/390 px                                       |
| Prochaine action      | Laisser le natif différé                                        |

## P8-AUD-01 — Audit indépendant

| Champ                 | Valeur                                             |
| --------------------- | -------------------------------------------------- |
| Identifiant           | P8-AUD-01                                          |
| Priorité              | P1                                                 |
| Responsable           | Auditeur indépendant non nommé ; GROK-30 non lancé |
| Description           | Remplir le gabarit d’audit sur un SHA exact        |
| État                  | À faire                                            |
| Dépendances           | SHA commun, P1                                     |
| Branche               | à déterminer                                       |
| Commit exact          | **à vérifier**                                     |
| Résultat des tests    | **à vérifier**                                     |
| Preuve de livraison   | `RUNAX_FINAL_AUDIT.md`                             |
| Critère de validation | Rapport signé, écarts listés                       |
| Prochaine action      | Nommer l’auditeur                                  |

## P9-DEP-01 — Recette et production

| Champ                 | Valeur                                                                         |
| --------------------- | ------------------------------------------------------------------------------ |
| Identifiant           | P9-DEP-01                                                                      |
| Priorité              | P0                                                                             |
| Responsable           | Dot pour la recette ; propriétaire pour tout GO                                |
| Description           | Vérifier l’état live Railway / `runax.ca` ; n’appliquer aucun changement en P0 |
| État                  | Bloqué par une dépendance externe                                              |
| Dépendances           | Confirmation fournisseur, DNS, SEC-P0                                          |
| Branche               | `feature/dot-runax-recette-alias-2027`                                         |
| Commit exact          | recette revendiquée `92ecab83` ; candidat langue `40e88079`                    |
| Résultat des tests    | CI GitHub connue ; état live **à vérifier**                                    |
| Preuve de livraison   | `docs/preproduction/railway-recette.md` ; registre #46                         |
| Critère de validation | SHA servi = SHA 4/4, HTTPS, noindex, refus anonymes                            |
| Prochaine action      | Lecture seule fournisseur par le titulaire ; aucune bascule en P0              |

## P9-MAIL-01 — Courriels de production

| Champ                 | Valeur                                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| Identifiant           | P9-MAIL-01                                                                   |
| Priorité              | P0                                                                           |
| Responsable           | Propriétaire                                                                 |
| Description           | Ouvrir Amazon SES au Canada et renseigner les identités exigées              |
| État                  | Bloqué par une dépendance externe                                            |
| Dépendances           | Compte SES, `CONTACT_EMAIL`, `PRIVACY_OFFICER_NAME`, `PRIVACY_OFFICER_EMAIL` |
| Branche               | `feature/claude-runax-candidat-2027`                                         |
| Commit exact          | `40e88079bf2db1178805debbca239fbb92a28c53`                                   |
| Résultat des tests    | Mode console hors production                                                 |
| Preuve de livraison   | `.env.example`, `docs/passation.md`                                          |
| Critère de validation | Serveur de production démarre ; courriel reçu et envoyé                      |
| Prochaine action      | Décision et ouverture de compte par le propriétaire                          |

## Vague 1 proposée (après P0)

Périmètres de fichiers non chevauchants. Aucun agent de cette vague n’est lancé.

| Chantier                   | Agent prévu | Périmètre                                                                              | Hors périmètre                                                     |
| -------------------------- | ----------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1. Intégration SHA commun  | GROK-06     | nouvelle branche ; reprise de `d6f39b32` + `2388b009`                                  | `main`, `gh-pages`, `codex/*` en écriture, pages PUBLIC Claude     |
| 2. SEC-P0-A rejeu          | GROK-02     | `tests/e2e/sec-p0a-*.spec.ts`, `tests/securite/`, `docs/securite/`                     | UI bureau, paiements                                               |
| 3. SEC-P0-B préparation    | GROK-03     | `docs/operations/sec-p0b-*.md`, scripts `revocations` en lecture                       | Activation réelle sans gardiens                                    |
| 4. Science récupération    | GROK-19     | `lib/intelligence/recovery-index.ts`, `lib/intelligence/recuperation.ts`, docs science | Pages réservées Claude                                             |
| 5. Bureau hors Aujourd’hui | GROK-04     | profil, confidentialité, équipement, carrière, administration                          | `app/mon-espace/page.tsx`, `membre.css`, `espace.ts`, pages PUBLIC |
