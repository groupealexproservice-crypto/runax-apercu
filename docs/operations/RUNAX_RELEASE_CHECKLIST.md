# RUNAX — Liste de contrôle de mise en production

Relevé : 2 janvier 2027. Toutes les conditions ci-dessous sont obligatoires. Un seul « non » ou « à vérifier » bloque la production.

## Conditions

| #   | Condition                                           | État au relevé                         | Preuve                                           |
| --- | --------------------------------------------------- | -------------------------------------- | ------------------------------------------------ |
| 1   | SHA exact unique de release                         | Non                                    | `40e88079`, `d6f39b32`, `2388b009` distincts     |
| 2   | CI 4/4 sur ce SHA                                   | À établir sur le SHA final             | CI actuelle par SHA, non héritée                 |
| 3   | SEC-P0-A fermé sur ce SHA                           | Non                                    | `docs/securite/acces-autrui.md`                  |
| 4   | SEC-P0-B fermé et journal activé                    | Non                                    | `docs/operations/sec-p0b-journal-revocations.md` |
| 5   | Passage complet `RUNAX_P0A_COMPLET=1`               | À vérifier                             | `docs/passation.md`                              |
| 6   | Aucune donnée personnelle réelle en recette         | À vérifier en live                     | fiches recette                                   |
| 7   | Paiements toujours selon décision écrite            | Fermés                                 | quatre drapeaux `false`                          |
| 8   | Hébergeur de production choisi, coût accepté        | Non                                    | `docs/operations/dossier-go-runax-2027.md`       |
| 9   | Courriels SES Canada et identités légales           | Non                                    | `.env.example`, passation                        |
| 10  | Sauvegarde créée, relue, restaurée chez l’hébergeur | À vérifier                             | `docs/sauvegardes.md`                            |
| 11  | Export DNS daté                                     | À vérifier                             | `docs/operations/bascule-runax-ca.md`            |
| 12  | Copie de la boutique vérifiée                       | À vérifier                             | `docs/operations/retour-boutique.md`             |
| 13  | Relecture juriste                                   | Non                                    | dossier GO                                       |
| 14  | Relecture santé / nutrition                         | Non                                    | dossier GO                                       |
| 15  | Relecture sciences du sport des huit moteurs        | Non                                    | `RUNAX_SCIENTIFIC_VALIDATION.md`                 |
| 16  | Audit indépendant signé                             | Non                                    | `RUNAX_FINAL_AUDIT.md` vide                      |
| 17  | Décision écrite du propriétaire sur le SHA          | Non                                    | `RUNAX_DECISIONS_REQUIRED.md`                    |
| 18  | `main` fusionné seulement après accord              | Non                                    | `main` intact `f0ab6e4e`                         |
| 19  | `NEXT_PUBLIC_INDEXABLE` selon décision d’ouverture  | `false`                                | `.env.example`                                   |
| 20  | Retour arrière DNS et application prêts             | Plan écrit                             | `docs/operations/retour-*.md`                    |
| 21  | Strava toujours exclu de l’IA et des partages       | Testé dans le dépôt                    | `docs/science/strava-exclusion.md`               |
| 22  | Aucun secret dans le dépôt                          | À revérifier au SHA final              | règle AGENTS.md                                  |
| 23  | Web mobile 320/390 px non régressé                  | À rejouer                              | `petits-ecrans.spec.ts`                          |
| 24  | FR/EN servis correctement                           | Testé sur `40e88079` ; live à vérifier | `recette-langue.spec.ts`                         |

## Verdict

**NO-GO production.** P0 ne coche aucune condition de mise en ligne.

## Tâche

| Champ                 | Valeur                                                    |
| --------------------- | --------------------------------------------------------- |
| Identifiant           | P9-CHK-01                                                 |
| Priorité              | P0                                                        |
| Responsable           | GROK-00 / GROK-01 pour la liste ; propriétaire pour le GO |
| Description           | Tenir les conditions obligatoires de production           |
| État                  | Développé                                                 |
| Dépendances           | Toutes les phases P1 à P8                                 |
| Branche               | `grok/runax-master-finalization-production`               |
| Commit exact          | base `40e88079bf2db1178805debbca239fbb92a28c53`           |
| Résultat des tests    | Voir CI des SHA cités                                     |
| Preuve de livraison   | ce fichier                                                |
| Critère de validation | 24 conditions à oui, SHA unique, accord écrit             |
| Prochaine action      | Ne pas déployer                                           |
