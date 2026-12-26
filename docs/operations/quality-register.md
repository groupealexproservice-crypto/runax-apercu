# Registre qualité

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture PR nº 22 et branches : 15 h 44 HNE. Relecture CI de la PR nº 25 : 15 h 45 HNE, puis 15 h 46 HNE sur `2fa7d6b7`, puis 15 h 54 HNE sur `212404ea`. Un contrôle n’est réussi que s’il a été exécuté et lu. Les chiffres d’un commit antérieur ne sont pas repris comme s’ils avaient été relancés par le pôle E.

## Contrôles lus sur GitHub

| Cible                     | Contrôle                                     | Résultat lu                   | Heure                                        |
| ------------------------- | -------------------------------------------- | ----------------------------- | -------------------------------------------- |
| PR nº 22, tête `ded0c00`  | `qualite`, `postgres`, `parcours`            | succès                        | 26 décembre 2026, après 15 h 13 HNE          |
| PR nº 22                  | Cursor Security Agent, Cursor Approval Agent | succès                        | même fenêtre                                 |
| PR nº 23, tête `3e142bc`  | `qualite`                                    | échec                         | 26 décembre 2026, 15 h 04 HNE                |
| PR nº 23                  | `postgres`                                   | échec                         | 26 décembre 2026, 15 h 05 HNE                |
| PR nº 23                  | `parcours`                                   | échec                         | 26 décembre 2026, 15 h 04 HNE                |
| PR nº 22                  | fusionnabilité                               | `mergeable: false`, `dirty`   | relu à 15 h 44 HNE                           |
| PR nº 25, tête `de461f14` | `qualite`, `postgres`, `parcours`            | en cours                      | 15 h 45 HNE ; aucun échec lu encore          |
| PR nº 25, tête `2fa7d6b7` | `qualite`, `postgres`, `parcours`            | en cours                      | 15 h 46 HNE ; aucun échec lu encore          |
| PR nº 25, tête `212404ea` | `postgres`                                   | queued et in_progress         | 15 h 54 HNE ; aucun échec lu                 |
| PR nº 25, tête `212404ea` | `qualite`                                    | queued                        | 15 h 54 HNE ; aucun échec lu                 |
| PR nº 25, tête `212404ea` | `parcours`                                   | in_progress et queued         | 15 h 54 HNE ; aucun échec lu                 |
| PR nº 25, tête `212404ea` | Cursor Approval, Cursor Security             | neutral                       | 15 h 54 HNE                                  |
| PR nº 25                  | fusionnabilité                               | `mergeable: true`, `unstable` | 15 h 54 HNE                                  |
| PR nº 22, tête `8dfd4228` | fusionnabilité                               | `mergeable: true`, `unstable` | relecture 15 h 56 HNE                        |
| PR nº 22, tête `8dfd4228` | `qualite`, `postgres`, `parcours`            | queued                        | relecture 15 h 56 HNE ; non déclarés réussis |

Les succès de CI de la PR nº 22 lus sur `ded0c00` portent sur cette tête antérieure. Ils ne sont pas reportés sur `8dfd4228`. La fusionnabilité `true` lue à 15 h 56 HNE n’est pas un succès de CI.

## Contrôles de ce lot pôle E

Ce lot ajoute seulement de la documentation. Il ne relance pas `npm test`, `npm run test:postgres`, `npm run e2e` ni `npm run build`. `node_modules` était absent de l’environnement au début du lot.

| Contrôle                                     | État                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| Présence des dix fichiers `docs/operations/` | confirmée dans le commit `0d38ac20`                                     |
| `docs/valuation/` d’origine conservé         | les fichiers de `ded0c00` restent ; ajout de `consolidation-sources.md` |
| Aucun secret ajouté                          | confirmé                                                                |
| CI de la PR nº 25, tête `212404ea`           | en cours à 15 h 54 HNE ; aucun échec lu ; non déclarée réussie          |
| Règle d’intégration                          | écrite dans `integration-rules.md` ; aucune fusion                      |

## Produit — anomalies bloquantes déjà connues

| Id   | Anomalie                                                                                                         | Bloque la production                                                           | Source                                                                                   |
| ---- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Q-01 | `runax.ca` sert Shopify, pas l’application Next.js                                                               | oui                                                                            | `curl -sI https://runax.ca`, en-tête `powered-by: Shopify`, 26 décembre 2026 15 h 42 HNE |
| Q-02 | Huit moteurs `termine: false`                                                                                    | oui pour l’objectif « moteurs fonctionnels »                                   | `docs/intelligence-moteurs.md` sur `ded0c00`                                             |
| Q-03 | PR nº 22 : conflit lu à 15 h 44 HNE ; à 15 h 56 HNE `mergeable: true`, `unstable`, CI de `8dfd4228` non terminée | oui pour une intégration unique tant que la CI n’est pas réussie               | API GitHub, relecture 15 h 56 HNE                                                        |
| Q-04 | PR nº 23, trois contrôles en échec                                                                               | oui pour toute fusion vers `main`                                              | check-runs GitHub                                                                        |
| Q-05 | Paiement réel fermé                                                                                              | oui pour l’infrastructure commerciale exploitable                              | `docs/valuation/commercial-assets.md` sur `ded0c00`                                      |
| Q-06 | Applications natives absentes                                                                                    | oui pour « applications web et mobiles opérationnelles »                       | `docs/valuation/asset-register.md` BA-011                                                |
| Q-07 | Titulaire juridique non établi sur `ded0c00`                                                                     | oui pour une valorisation opposable                                            | `docs/valuation/intellectual-property.md`                                                |
| Q-08 | Contrôle cinq minutes : passages lus à 15 h 47 et 15 h 54 HNE ; surveillance non déclarée vérifiée au-delà       | oui pour « surveillance automatisée » déclarée active au-delà des passages lus | `incident-register.md`                                                                   |

## Règle

Aucune mise en production avec une ligne bloquante encore ouverte. L’intégration d’une pull request exige les contrôles obligatoires de `integration-rules.md`. Un contrôle en cours n’autorise pas l’intégration.
