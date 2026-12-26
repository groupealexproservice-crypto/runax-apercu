# Propriété des tâches

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Un seul pôle écrit une branche donnée. Les autres lisent, commentent dans leur passation, et n’écrasent pas. L’intégration suit `integration-rules.md` et n’est pas exécutée par le pôle E.

## Branches réservées

| Branche                                    | Propriétaire            | Droit d’écriture | Interdit                                                                            |
| ------------------------------------------ | ----------------------- | ---------------- | ----------------------------------------------------------------------------------- |
| `feature/grok-super-lab-a`                 | Pôle A                  | pôle A seulement | tête `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89` ; les autres pôles n’y poussent pas |
| `cursor/pole-a-moteurs-science`            | hors écriture du pôle E | lecture          | tête `cc5dd6979db66492897195e48b6967f41feb634e` ; PR nº 26                          |
| `feature/benex-revue-moteurs`              | hors écriture du pôle E | lecture          | tête `7f8a6b14d191a3ee9a5212e45da03797f06fe77e` ; PR nº 30                          |
| `feature/benex-pole-b-produit`             | Pôle B                  | pôle B seulement | encore absente du distant à 15 h 59 HNE                                             |
| `feature/benex-pole-c-infra`               | Pôle C                  | pôle C seulement | encore absente du distant à 15 h 59 HNE                                             |
| `cursor/pole-c-infra-mobile-preprod`       | hors écriture du pôle E | lecture          | tête `6a2ae98fe415dade19f4ed71accb6050b38ec0d2` ; PR nº 28                          |
| `cursor/benex-pole-c-infra-ce58`           | hors écriture du pôle E | lecture          | tête `9f9c20929b0d8b443c779917ce10b48cd9bc7c75` ; PR nº 29                          |
| `feature/benex-pole-d-qualite`             | Pôle D                  | pôle D seulement | encore absente du distant à 15 h 59 HNE                                             |
| `cursor/pole-d-qualite-securite-perf-d2c6` | hors écriture du pôle E | lecture          | tête `64e756e87f1815d4510973617da0638247a07c86` ; PR nº 27                          |
| `feature/benex-pole-e-operations`          | Pôle E                  | pôle E seulement | ne pas fusionner la pull request de ce lot                                          |
| `feature/challenges-and-recap`             | hors écriture des pôles | lecture          | tête `e40afc761d842e08488c746cfd5a69bbeefda728` après la PR nº 24                   |
| `main`                                     | hors écriture des pôles | lecture          | ne pas fusionner                                                                    |
| `gh-pages`                                 | hors écriture des pôles | lecture          | ne pas écraser                                                                      |

## Fichiers

| Zone                                           | Propriétaire d’écriture                                                                                    | Lecteurs                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `docs/operations/*`                            | pôle E pour la création ; ensuite chaque pôle met à jour sa ligne de passation, de backlog et de propriété | tous les agents, y compris Grok, Claude et ChatGPT |
| `docs/valuation/` sur `ded0c00`                | pôle A / patrimoine, sans fusionner avec `e40afc7`                                                         | E, D                                               |
| `docs/valuation/consolidation-sources.md`      | pôle E, sur `feature/benex-pole-e-operations` seulement                                                    | tous                                               |
| `docs/valuation/` sur `e40afc7`                | déjà fusionné dans `feature/challenges-and-recap` par la PR nº 24                                          | E, A                                               |
| `lib/intelligence/`                            | pôle A                                                                                                     | B, D                                               |
| `app/**`, `components/**`                      | pôle B, une fois sa branche créée                                                                          | A, D                                               |
| hébergement, DNS, paiement, secrets hors dépôt | pôle C pour la préparation seulement                                                                       | fondateur pour toute dépense ou tout accès         |
| tests, CI, sécurité                            | pôle D                                                                                                     | tous                                               |

## Pull requests ouvertes à ne pas fusionner depuis ce registre

| PR    | Tête                                                    | Base                                       | État lu                                                                                        | Propriétaire de suivi |
| ----- | ------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------- | --------------------- |
| nº 22 | `feature/grok-super-lab-a` (`8dfd4228`)                 | `feature/challenges-and-recap`             | ouverte, `mergeable: true`, `unstable` ; contrôles GitHub pas tous terminés                    | A, E                  |
| nº 25 | `feature/benex-pole-e-operations` (`4aa7f291`)          | `feature/grok-super-lab-a`                 | ouverte, non fusionnée, `mergeable: true`, `unstable`                                          | E                     |
| nº 26 | `cursor/pole-a-moteurs-science` (`cc5dd697`)            | `feature/challenges-and-recap`             | ouverte ; `qualite` succès ; autres contrôles pas tous terminés                                | A, E                  |
| nº 27 | `cursor/pole-d-qualite-securite-perf-d2c6` (`64e756e8`) | `feature/challenges-and-recap`             | ouverte ; contrôles pas terminés                                                               | D, E                  |
| nº 28 | `cursor/pole-c-infra-mobile-preprod` (`6a2ae98f`)       | `feature/challenges-and-recap`             | ouverte ; préproduction Docker, santé, PWA ; contrôles en file ou en cours                     | C, E                  |
| nº 29 | `cursor/benex-pole-c-infra-ce58` (`9f9c2092`)           | `feature/grok-super-lab-a`                 | ouverte, `mergeable: false`, `dirty` ; checkout fermé ; Docker non construit selon son rapport | C, E                  |
| nº 30 | `feature/benex-revue-moteurs` (`7f8a6b14`)              | `cursor/pole-a-moteurs-science`            | ouverte, non fusionnée ; corrections de revue                                                  | A, E                  |
| nº 23 | `docs/asset-value-assurance` (`3e142bc`)                | `main`                                     | brouillon, contrôles `qualite`, `postgres` et `parcours` en échec                              | E, D                  |
| nº 18 | `cursor/benex-interface-claire-3ed8`                    | `cursor/benex-architecture-futuriste-3ed8` | ouverte, non fusionnée                                                                         | B, E                  |
| nº 19 | `cursor/benex-moteur-entrainement-3ed8`                 | `cursor/benex-interface-claire-3ed8`       | ouverte, non fusionnée                                                                         | A, B, E               |

La PR nº 24 est fusionnée. Elle n’est plus une tâche d’écriture. Son contenu se lit sur `e40afc7`.

## Règle de conflit

Si deux pôles doivent toucher le même fichier, le second attend la passation du premier dans `handover-log.md`. En cas de doute, le pôle E tranche l’ordre d’écriture. Il ne fusionne pas à la place du fondateur.
