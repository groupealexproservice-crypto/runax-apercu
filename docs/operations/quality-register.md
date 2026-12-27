# Registre qualité

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 17 HNE. Lot 3 : 19 h 57 HNE. Un contrôle n’est réussi que s’il a été exécuté et lu. Les chiffres d’un commit antérieur ne sont pas repris comme s’ils avaient été relancés par le pôle E.

## Intégration lot 3 — 26 décembre 2026 vers 19 h 40 HNE

CI GitHub lue sur `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` : `qualite`, `postgres`, `parcours` et `docker-preprod` en `success`.

Contrôles locaux avant intégration, tête `e2ec3f66` :

| Commande                | Résultat lu                                  |
| ----------------------- | -------------------------------------------- |
| `npm run lint`          | code 0                                       |
| `npm run typecheck`     | code 0                                       |
| `npm run format:check`  | `All matched files use Prettier code style!` |
| `npm test`              | 156 fichiers, 2042 tests réussis             |
| `npm run verif`         | `Vérifications de marque : OK.`              |
| `npm run build`         | `Compiled successfully` ; 103 pages          |
| `npm run test:postgres` | 32 fichiers, 549 tests réussis               |
| `npm run e2e`           | 400 réussis, 18 ignorés                      |

Contrôles locaux après intégration des PR nº 34, nº 37 et nº 31, tête `c58896224820cd1306cfddb928639bf95ad5ee52` plus `tests/unit/verrou-shopify.test.ts` :

| Commande                | Résultat lu                                  |
| ----------------------- | -------------------------------------------- |
| `npm run lint`          | code 0                                       |
| `npm run typecheck`     | code 0                                       |
| `npm run format:check`  | `All matched files use Prettier code style!` |
| `npm test`              | 158 fichiers, 2051 tests réussis             |
| `npm run verif`         | `Vérifications de marque : OK.`              |
| `npm run build`         | `Compiled successfully` ; 103 pages          |
| `npm run test:postgres` | 32 fichiers, 551 tests réussis               |
| `npm run e2e`           | 402 réussis, 18 ignorés                      |

Verrou Shopify : `tests/unit/verrou-shopify.test.ts`, `tests/unit/checkout-shopify.test.ts` et `tests/e2e/coaching-commercial-ferme.spec.ts` (bureau et mobile) réussis.

CI GitHub lue sur `da9fd34cf3259fa3a871de1f9d5d84706a7a8779` (PR nº 42) : `qualite` success à 00:42:46Z, `parcours` success à 00:53:36Z, `postgres` success à 00:56:11Z, `docker-preprod` success. Cursor Approval et Cursor Security : success. PR `mergeable: true`, `clean`. Non fusionnée.

## Mission 3 — audit des huit moteurs, 27 décembre 2026

Branche `cursor/phase2-audit-8-moteurs-841a`. Contrôles locaux après correctifs, distincts de la CI GitHub.

| Commande                | Résultat lu                                  |
| ----------------------- | -------------------------------------------- |
| `npm run lint`          | code 0                                       |
| `npm run typecheck`     | code 0                                       |
| `npm run format:check`  | `All matched files use Prettier code style!` |
| `npm test`              | 159 fichiers, 2063 tests réussis             |
| `npm run verif`         | `Vérifications de marque : OK.`              |
| `npm run build`         | `Compiled successfully`                      |
| `npm run test:postgres` | 32 fichiers, 549 tests réussis               |

Distinction récupération : `tests/unit/audit-8-moteurs-recuperation-distinction.test.ts`. Combinaison PR nº 39 `c8cf19c5` (contient `7a3d4272`) + PR nº 43 `8890ddc3` : 168 fichiers, 2138 tests ; PostgreSQL 556 tests ; `schema_migrations=0028`. Détail : `docs/operations/etat-phase2-audit-8-moteurs.md`. Aucun moteur n’est déclaré scientifiquement validé.

## Réconciliation v2 — contrôles locaux du 26 décembre 2026 vers 18 h 15 HNE

Tête de code : `2c47cb6254fe9a8368d1465e9cf93f1ef321a343`. Ces chiffres sont des exécutions locales, distinctes de la CI GitHub.

| Commande                                       | Résultat lu                                  |
| ---------------------------------------------- | -------------------------------------------- |
| `npm run lint`                                 | code 0                                       |
| `npm run typecheck`                            | code 0                                       |
| `npm run format:check`                         | `All matched files use Prettier code style!` |
| `npm test`                                     | 155 fichiers, 2031 tests réussis             |
| `npm run verif`                                | `Vérifications de marque : OK.`              |
| `npm run build`                                | `Compiled successfully`                      |
| `npm run test:postgres`                        | 32 fichiers, 549 tests réussis               |
| Playwright `coaching-commercial-ferme.spec.ts` | 2 réussis                                    |
| Playwright `preprod-compose.spec.ts`           | 1 réussi                                     |

La CI GitHub de `cursor/phase2-reconciliation-v2` n’était pas encore lue à ce relevé.

## Contrôles lus sur GitHub

| Cible                     | Contrôle                                            | Résultat lu                   | Heure                                          |
| ------------------------- | --------------------------------------------------- | ----------------------------- | ---------------------------------------------- |
| PR nº 22, tête `ded0c00`  | `qualite`, `postgres`, `parcours`                   | succès                        | 26 décembre 2026, après 15 h 13 HNE            |
| PR nº 22                  | Cursor Security Agent, Cursor Approval Agent        | succès                        | même fenêtre                                   |
| PR nº 23, tête `3e142bc`  | `qualite`                                           | échec                         | 26 décembre 2026, 15 h 04 HNE                  |
| PR nº 23                  | `postgres`                                          | échec                         | 26 décembre 2026, 15 h 05 HNE                  |
| PR nº 23                  | `parcours`                                          | échec                         | 26 décembre 2026, 15 h 04 HNE                  |
| PR nº 22                  | fusionnabilité                                      | `mergeable: false`, `dirty`   | relu à 15 h 44 HNE                             |
| PR nº 25, tête `de461f14` | `qualite`, `postgres`, `parcours`                   | en cours                      | 15 h 45 HNE ; aucun échec lu encore            |
| PR nº 25, tête `2fa7d6b7` | `qualite`, `postgres`, `parcours`                   | en cours                      | 15 h 46 HNE ; aucun échec lu encore            |
| PR nº 25, tête `212404ea` | `postgres`                                          | queued et in_progress         | 15 h 54 HNE ; aucun échec lu                   |
| PR nº 25, tête `212404ea` | `qualite`                                           | queued                        | 15 h 54 HNE ; aucun échec lu                   |
| PR nº 25, tête `212404ea` | `parcours`                                          | in_progress et queued         | 15 h 54 HNE ; aucun échec lu                   |
| PR nº 25, tête `212404ea` | Cursor Approval, Cursor Security                    | neutral                       | 15 h 54 HNE                                    |
| PR nº 25                  | fusionnabilité                                      | `mergeable: true`, `unstable` | 15 h 54 HNE                                    |
| PR nº 22, tête `8dfd4228` | fusionnabilité                                      | `mergeable: true`, `unstable` | 15 h 59 HNE                                    |
| PR nº 22, tête `8dfd4228` | Cursor Approval, Cursor Security                    | succès                        | 15 h 59 HNE                                    |
| PR nº 22, tête `8dfd4228` | `qualite`, `postgres`, `parcours`                   | queued ou in_progress         | 15 h 59 HNE ; pas tous terminés                |
| PR nº 25, tête `4aa7f291` | `qualite`, `postgres`, `parcours`                   | queued                        | 15 h 59 HNE ; aucun échec lu                   |
| PR nº 25, tête `4aa7f291` | Cursor Approval, Cursor Security                    | in_progress                   | 15 h 59 HNE                                    |
| PR nº 26, tête `cc5dd697` | `qualite`                                           | succès                        | 15 h 59 HNE                                    |
| PR nº 26, tête `cc5dd697` | `postgres`, `parcours`                              | in_progress                   | 15 h 59 HNE ; pas tous terminés                |
| PR nº 26, tête `cc5dd697` | Cursor Approval, Cursor Security                    | succès                        | 15 h 59 HNE                                    |
| PR nº 27, tête `64e756e8` | `qualite`, `postgres`, `parcours`                   | in_progress                   | 15 h 59 HNE ; pas terminés                     |
| PR nº 27, tête `64e756e8` | Cursor Approval, Cursor Security                    | neutral                       | 15 h 59 HNE                                    |
| PR nº 28, tête `6a2ae98f` | `qualite`, `postgres`, `parcours`                   | queued                        | 15 h 59 HNE                                    |
| PR nº 28, tête `6a2ae98f` | `docker-preprod`                                    | in_progress                   | 15 h 59 HNE                                    |
| PR nº 29, tête `9f9c2092` | fusionnabilité                                      | `mergeable: false`, `dirty`   | 15 h 59 HNE                                    |
| PR nº 29, tête `9f9c2092` | Cursor Approval, Cursor Security                    | neutral                       | 15 h 59 HNE                                    |
| PR nº 30, tête `7f8a6b14` | `qualite`, `postgres`, `parcours`                   | queued                        | 15 h 59 HNE                                    |
| PR nº 30, tête `7f8a6b14` | Cursor Approval, Cursor Security                    | neutral                       | 15 h 59 HNE                                    |
| PR nº 25, tête `e72e7258` | Cursor Security                                     | succès                        | 16 h 04 HNE                                    |
| PR nº 25, tête `e72e7258` | Cursor Approval                                     | in_progress                   | 16 h 04 HNE                                    |
| PR nº 25, tête `e72e7258` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 04 HNE ; aucun échec lu                   |
| PR nº 25                  | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 05 HNE                                    |
| PR nº 25, tête `e72e7258` | Cursor Approval, Cursor Security                    | succès                        | 16 h 05 HNE                                    |
| PR nº 25, tête `e72e7258` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 05 HNE ; aucun échec lu                   |
| PR nº 29, tête `ff5cd74a` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 05 HNE                                    |
| PR nº 25, tête `0abfe789` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 13 HNE ; aucun échec lu                   |
| PR nº 25, tête `0abfe789` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 13 HNE                                    |
| PR nº 22, tête `150133d0` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 13 HNE ; aucun échec lu                   |
| PR nº 22, tête `150133d0` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 13 HNE                                    |
| PR nº 29, tête `ff5cd74a` | `postgres`, `qualite`                               | queued                        | 16 h 13 HNE                                    |
| PR nº 29, tête `ff5cd74a` | `parcours`                                          | in_progress                   | 16 h 13 HNE                                    |
| PR nº 29, tête `ff5cd74a` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 13 HNE                                    |
| PR nº 34, tête `8254904f` | fusionnabilité                                      | `mergeable: false`, `dirty`   | 16 h 14 HNE                                    |
| PR nº 25, tête `f7cfcb3e` | `postgres`, `qualite`, `parcours`                   | queued                        | 16 h 16 HNE ; aucun échec lu                   |
| PR nº 25, tête `f7cfcb3e` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 16 HNE                                    |
| PR nº 29, tête `fcbb8ee3` | `postgres`, `parcours`, `qualite`                   | queued                        | 16 h 16 HNE ; aucun échec lu                   |
| PR nº 29, tête `fcbb8ee3` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 16 HNE                                    |
| PR nº 34, tête `8254904f` | fusionnabilité                                      | `mergeable: false`, `dirty`   | 16 h 18 HNE                                    |
| PR nº 25, tête `e86a7b77` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 20 HNE ; aucun échec lu                   |
| PR nº 25, tête `e86a7b77` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 20 HNE ; démarrage refusé                 |
| PR nº 36, tête `f7bc620c` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 23 HNE ; aucun succès lu                  |
| PR nº 33, tête `27f6b0de` | `qualite`, `postgres`                               | queued                        | 16 h 23 HNE                                    |
| PR nº 33, tête `27f6b0de` | `parcours`                                          | in_progress                   | 16 h 23 HNE                                    |
| PR nº 32, tête `9b26b75e` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 23 HNE ; aucun succès lu                  |
| PR nº 35, tête `3bed0316` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 23 HNE ; aucun succès lu                  |
| PR nº 25, tête `bb6f25a9` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 27 HNE ; aucun échec lu                   |
| PR nº 25, tête `bb6f25a9` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 27 HNE ; démarrage refusé                 |
| PR nº 22, tête `3fe8e66d` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 28 HNE                                    |
| PR nº 34, tête `36f61d54` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 28 HNE                                    |
| PR nº 29, tête `d3524263` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 28 HNE                                    |
| PR nº 25, tête `4afcbb22` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 31 HNE ; aucun échec lu                   |
| PR nº 25, tête `4afcbb22` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 31 HNE ; aucun échec lu                   |
| PR nº 22, tête `d12fa476` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 31 HNE ; aucun échec lu                   |
| PR nº 22, tête `d12fa476` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 31 HNE ; aucun échec lu                   |
| PR nº 22, tête `3fe8e66d` | Playwright refus d’administration                   | 4 réussis, bureau et mobile   | lu au contrôle de 16 h 31 HNE ; non rejoué ici |
| PR nº 22, tête `d12fa476` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 32 HNE                                    |
| PR nº 34, tête `36f61d54` | fusionnabilité                                      | `unknown`                     | 16 h 32 HNE                                    |
| PR nº 29, tête `715852af` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 32 HNE                                    |
| PR nº 25, tête `5752a2d1` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 33 HNE ; aucun échec lu                   |
| PR nº 25, tête `5752a2d1` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 33 HNE ; démarrage refusé                 |
| PR nº 22, tête `d12fa476` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 34 HNE                                    |
| PR nº 34, tête `36f61d54` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 34 HNE                                    |
| PR nº 29, tête `6202fad5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 34 HNE                                    |
| PR nº 25, tête `cff99eb5` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 41 HNE ; aucun échec lu                   |
| PR nº 25, tête `cff99eb5` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 41 HNE ; démarrage refusé                 |
| PR nº 22, tête `d12fa476` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 41 HNE                                    |
| PR nº 34, tête `36f61d54` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 41 HNE                                    |
| PR nº 29, tête `6202fad5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 41 HNE                                    |
| PR nº 30, tête `9d416866` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 41 HNE                                    |
| PR nº 37, tête `5d9c517f` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 41 HNE                                    |
| PR nº 25, tête `c5b3ca44` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 44 HNE ; aucun échec lu                   |
| PR nº 25, tête `c5b3ca44` | Cursor Approval, Cursor Security                    | in_progress                   | 16 h 44 HNE ; aucun échec lu                   |
| PR nº 22, tête `73b9c7f5` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 44 HNE ; aucun échec lu                   |
| PR nº 22, tête `73b9c7f5` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 44 HNE ; démarrage refusé                 |
| PR nº 22, tête `73b9c7f5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 44 HNE                                    |
| PR nº 29, tête `6202fad5` | `postgres`, `qualite`, `parcours`                   | queued                        | 16 h 44 HNE ; aucun échec lu                   |
| PR nº 29, tête `6202fad5` | `docker-preprod`                                    | queued au contrôle            | 16 h 44 HNE ; relecture : un job in_progress   |
| PR nº 29, tête `6202fad5` | Cursor Security                                     | succès                        | 16 h 44 HNE                                    |
| PR nº 29, tête `6202fad5` | Cursor Approval                                     | neutral                       | 16 h 44 HNE ; démarrage refusé                 |
| PR nº 29, tête `6202fad5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 44 HNE                                    |
| PR nº 34, tête `36f61d54` | fusionnabilité                                      | `unknown`                     | 16 h 44 HNE                                    |
| PR nº 38, tête `ce184f05` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 44 HNE                                    |
| PR nº 25, tête `0ea38884` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 50 HNE ; aucun échec lu                   |
| PR nº 25, tête `0ea38884` | Cursor Approval, Cursor Security                    | succès                        | 16 h 50 HNE ; la CI GitHub n’est pas terminée  |
| PR nº 25, tête `0ea38884` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 50 HNE                                    |
| PR nº 22, tête `73b9c7f5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 50 HNE                                    |
| PR nº 29, tête `6202fad5` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 50 HNE                                    |
| PR nº 34, tête `47b691e0` | `postgres`, `qualite`, `parcours`                   | queued                        | 16 h 50 HNE ; aucun échec lu                   |
| PR nº 34, tête `47b691e0` | Cursor Security                                     | in_progress                   | 16 h 50 HNE                                    |
| PR nº 34, tête `47b691e0` | Cursor Approval                                     | neutral                       | 16 h 50 HNE ; démarrage refusé                 |
| PR nº 34, tête `47b691e0` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 50 HNE                                    |
| PR nº 38, tête `71e5335a` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 50 HNE                                    |
| PR nº 25, tête `b17653c4` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 56 HNE ; aucun échec lu                   |
| PR nº 25, tête `b17653c4` | Cursor Security                                     | succès                        | 16 h 56 HNE ; la CI GitHub n’est pas terminée  |
| PR nº 25, tête `b17653c4` | Cursor Approval                                     | neutral                       | 16 h 56 HNE ; démarrage refusé                 |
| PR nº 25, tête `b17653c4` | fusionnabilité                                      | `unknown`                     | 16 h 56 HNE                                    |
| PR nº 22, tête `8fa81acf` | `qualite`, `postgres`, `parcours`                   | queued                        | 16 h 56 HNE ; aucun échec lu                   |
| PR nº 22, tête `8fa81acf` | Cursor Approval, Cursor Security                    | neutral                       | 16 h 56 HNE ; démarrage refusé                 |
| PR nº 22, tête `8fa81acf` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 56 HNE                                    |
| PR nº 29, tête `5cc36ac3` | `postgres`, `docker-preprod`, `qualite`, `parcours` | queued                        | 16 h 56 HNE ; aucun échec lu                   |
| PR nº 29, tête `5cc36ac3` | Cursor Security                                     | succès                        | 16 h 56 HNE                                    |
| PR nº 29, tête `5cc36ac3` | Cursor Approval                                     | neutral                       | 16 h 56 HNE ; démarrage refusé                 |
| PR nº 29, tête `5cc36ac3` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 56 HNE                                    |
| PR nº 34, tête `47b691e0` | `postgres`, `qualite`, `parcours`                   | queued                        | 16 h 56 HNE ; aucun échec lu                   |
| PR nº 34, tête `47b691e0` | Cursor Security                                     | succès                        | 16 h 56 HNE                                    |
| PR nº 34, tête `47b691e0` | Cursor Approval                                     | neutral                       | 16 h 56 HNE ; démarrage refusé                 |
| PR nº 34, tête `47b691e0` | fusionnabilité                                      | `unknown`                     | 16 h 56 HNE                                    |
| PR nº 38, tête `08548cf3` | fusionnabilité                                      | `mergeable: true`, `unstable` | 16 h 56 HNE                                    |
| PR nº 25, tête `a47ee906` | `qualite`, `postgres`, `parcours`                   | queued                        | 17 h 02 HNE ; aucun échec lu                   |
| PR nº 25, tête `a47ee906` | Cursor Security                                     | succès                        | 17 h 02 HNE ; la CI GitHub n’est pas terminée  |
| PR nº 25, tête `a47ee906` | Cursor Approval                                     | in_progress                   | 17 h 02 HNE ; aucun échec lu                   |
| PR nº 25, tête `a47ee906` | Cursor Approval, Cursor Security                    | succès                        | 17 h 04 HNE ; la CI GitHub n’est pas terminée  |
| PR nº 25, tête `a47ee906` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 04 HNE                                    |
| PR nº 22, tête `8fa81acf` | `qualite`, `postgres`, `parcours`                   | queued                        | 17 h 02 HNE ; aucun échec lu                   |
| PR nº 22, tête `8fa81acf` | Cursor Approval, Cursor Security                    | neutral                       | 17 h 02 HNE ; démarrage refusé                 |
| PR nº 22, tête `8fa81acf` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 04 HNE                                    |
| PR nº 29, tête `5cc36ac3` | `postgres`, `docker-preprod`, `qualite`, `parcours` | queued                        | 17 h 02 HNE ; aucun échec lu                   |
| PR nº 29, tête `5cc36ac3` | Cursor Security                                     | succès                        | 17 h 02 HNE                                    |
| PR nº 29, tête `5cc36ac3` | Cursor Approval                                     | neutral                       | 17 h 02 HNE ; démarrage refusé                 |
| PR nº 29, tête `367c269f` | `postgres`, `docker-preprod`, `qualite`, `parcours` | queued                        | 17 h 04 HNE ; aucun échec lu                   |
| PR nº 29, tête `367c269f` | Cursor Approval, Cursor Security                    | in_progress                   | 17 h 04 HNE ; aucun échec lu                   |
| PR nº 29, tête `367c269f` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 04 HNE                                    |
| PR nº 34, tête `47b691e0` | `postgres`, `qualite`, `parcours`                   | queued                        | 17 h 02 HNE ; aucun échec lu                   |
| PR nº 34, tête `47b691e0` | Cursor Security                                     | succès                        | 17 h 02 HNE                                    |
| PR nº 34, tête `47b691e0` | Cursor Approval                                     | neutral                       | 17 h 02 HNE ; démarrage refusé                 |
| PR nº 34, tête `47b691e0` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 04 HNE                                    |
| PR nº 38, tête `08548cf3` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 02 HNE                                    |
| PR nº 25, tête `36862f44` | `qualite`, `postgres`, `parcours`                   | queued                        | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 25, tête `36862f44` | Cursor Approval, Cursor Security                    | in_progress                   | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 25, tête `36862f44` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 06 HNE                                    |
| PR nº 22, tête `8fa81acf` | `qualite`, `postgres`, `parcours`                   | queued                        | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 22, tête `8fa81acf` | Cursor Approval, Cursor Security                    | neutral                       | 17 h 06 HNE ; démarrage refusé                 |
| PR nº 22, tête `8fa81acf` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 06 HNE                                    |
| PR nº 29, tête `367c269f` | `postgres`, `docker-preprod`, `qualite`, `parcours` | queued                        | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 29, tête `367c269f` | Cursor Approval, Cursor Security                    | in_progress                   | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 29, tête `367c269f` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 06 HNE                                    |
| PR nº 34, tête `47b691e0` | `postgres`, `qualite`, `parcours`                   | queued                        | 17 h 06 HNE ; aucun échec lu                   |
| PR nº 34, tête `47b691e0` | Cursor Security                                     | succès                        | 17 h 06 HNE                                    |
| PR nº 34, tête `47b691e0` | Cursor Approval                                     | neutral                       | 17 h 06 HNE ; démarrage refusé                 |
| PR nº 34, tête `47b691e0` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 06 HNE                                    |
| PR nº 38, tête `08548cf3` | fusionnabilité                                      | non relue à ce passage        | 17 h 06 HNE                                    |
| PR nº 38, tête `6190cc40` | fusionnabilité                                      | `unknown`                     | 17 h 07 HNE                                    |
| PR nº 25, tête `391a44bc` | `qualite`, `postgres`, `parcours`                   | queued                        | 17 h 17 HNE ; aucun échec lu                   |
| PR nº 25, tête `391a44bc` | Cursor Approval, Cursor Security                    | neutral                       | 17 h 17 HNE ; démarrage refusé                 |
| PR nº 25, tête `391a44bc` | fusionnabilité                                      | `unknown`                     | 17 h 18 HNE                                    |
| PR nº 22, tête `089605c0` | `qualite`, `parcours`, `postgres`                   | queued                        | 17 h 17 HNE ; aucun échec lu                   |
| PR nº 22, tête `089605c0` | Cursor Approval, Cursor Security                    | succès                        | 17 h 17 HNE ; la CI GitHub n’est pas terminée  |
| PR nº 22, tête `4b50826a` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 18 HNE                                    |
| PR nº 29, tête `f32f00c8` | `parcours`, `postgres`, `qualite`, `docker-preprod` | queued                        | 17 h 17 HNE ; aucun échec lu                   |
| PR nº 29, tête `f32f00c8` | Cursor Approval, Cursor Security                    | neutral                       | 17 h 17 HNE ; démarrage refusé                 |
| PR nº 29, tête `f32f00c8` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 18 HNE                                    |
| PR nº 34, tête `89a3b9a1` | `parcours`, `postgres`, `qualite`                   | queued                        | 17 h 17 HNE ; aucun échec lu                   |
| PR nº 34, tête `89a3b9a1` | Cursor Approval, Cursor Security                    | neutral                       | 17 h 17 HNE ; démarrage refusé                 |
| PR nº 34, tête `89a3b9a1` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 18 HNE                                    |
| PR nº 38, tête `6190cc40` | fusionnabilité                                      | `mergeable: true`, `unstable` | 17 h 18 HNE                                    |

Les succès de CI de la PR nº 22 lus sur `ded0c00` portent sur cette tête antérieure. Ils ne sont pas reportés sur `8dfd4228`. La fusionnabilité `true` n’est pas un succès de CI.

## Contrôles de ce lot pôle E

Ce lot ajoute seulement de la documentation. Il ne relance pas `npm test`, `npm run test:postgres`, `npm run e2e` ni `npm run build`. `node_modules` était absent de l’environnement au début du lot.

| Contrôle                                     | État                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Présence des dix fichiers `docs/operations/` | confirmée dans le commit `0d38ac20`                                                                                       |
| `docs/valuation/` d’origine conservé         | les fichiers de `ded0c00` restent ; ajout de `consolidation-sources.md`                                                   |
| Aucun secret ajouté                          | confirmé                                                                                                                  |
| CI de la PR nº 25, tête `391a44bc`           | GitHub encore queued à 17 h 17 HNE ; Cursor Approval et Cursor Security `neutral` ; aucun échec lu ; non déclarée réussie |
| Règle d’intégration                          | écrite dans `integration-rules.md` ; aucune fusion                                                                        |

## Produit — anomalies bloquantes déjà connues

| Id   | Anomalie                                                                                               | Bloque la production                                                               | Source                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Q-01 | `runax.ca` sert Shopify, pas l’application Next.js                                                     | oui                                                                                | `curl -sI https://runax.ca`, 200 et CDN Shopify, 26 décembre 2026 15 h 59 HNE |
| Q-02 | Huit moteurs `termine: false`                                                                          | oui pour l’objectif « moteurs fonctionnels »                                       | `docs/intelligence-moteurs.md` sur `8dfd4228`                                 |
| Q-03 | PR nº 22 fusionnée ; CI de `e2ec3f66` lue au vert                                                      | non pour cette fusion ; d’autres PR restent hors de `feature/challenges-and-recap` | API GitHub, 26 décembre 2026 vers 19 h 11 HNE                                 |
| Q-04 | PR nº 23, trois contrôles en échec                                                                     | oui pour toute fusion vers `main`                                                  | check-runs GitHub                                                             |
| Q-05 | Paiement réel fermé ; checkout Shopify fermé                                                           | oui pour l’infrastructure commerciale exploitable                                  | `docs/mise-en-ligne-runax-ca.md` sur `8dfd4228`                               |
| Q-06 | Applications natives absentes                                                                          | oui pour « applications web et mobiles opérationnelles »                           | `docs/valuation/asset-register.md` BA-011                                     |
| Q-07 | Titulaire juridique non établi sur `ded0c00`                                                           | oui pour une valorisation opposable                                                | `docs/valuation/intellectual-property.md`                                     |
| Q-08 | Contrôle cinq minutes : passages lus jusqu’à 17 h 17 HNE ; surveillance non déclarée vérifiée au-delà  | oui pour « surveillance automatisée » déclarée active au-delà des passages lus     | `incident-register.md`                                                        |
| Q-09 | PR nº 29 tête `f32f00c8` `mergeable: true`, `unstable` ; CI GitHub encore queued                       | oui pour intégrer cette contribution tant que la CI n’est pas réussie              | API GitHub, 17 h 17 HNE                                                       |
| Q-10 | 404 et page blanche signalés ; Playwright lu sur `3fe8e66` : 4 réussis ; CI de `089605c0` non terminée | oui tant que la CI de la tête actuelle n’est pas réussie                           | contrôle de 17 h 17 HNE ; pôle E n’a pas rejoué le parcours                   |

## Règle

Aucune mise en production avec une ligne bloquante encore ouverte. L’intégration d’une pull request exige les contrôles obligatoires de `integration-rules.md`. Un contrôle en cours n’autorise pas l’intégration.
