# Propriété des tâches

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 06 HNE. Un seul pôle écrit une branche donnée. Les autres lisent, commentent dans leur passation, et n’écrasent pas. L’intégration suit `integration-rules.md` et n’est pas exécutée par le pôle E.

## Branches réservées

| Branche                                    | Propriétaire            | Droit d’écriture | Interdit                                                                              |
| ------------------------------------------ | ----------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| `feature/grok-super-lab-a`                 | Pôle A                  | pôle A seulement | tête `8fa81acf8cdb` à 17 h 06 HNE ; les autres pôles n’y poussent pas                 |
| `cursor/pole-a-moteurs-science`            | hors écriture du pôle E | lecture          | tête `cc5dd6979db66492897195e48b6967f41feb634e` ; PR nº 26                            |
| `feature/benex-revue-moteurs`              | hors écriture du pôle E | lecture          | tête `9d4168668a72` à 17 h 06 HNE ; PR nº 30                                          |
| `feature/benex-revue-securite`             | hors écriture du pôle E | lecture          | tête `6c447b274076` à 17 h 06 HNE                                                     |
| `feature/benex-tests-integration`          | hors écriture du pôle E | lecture          | tête `5d9c517f2df7` à 17 h 06 HNE ; PR nº 37                                          |
| `feature/benex-reconciliation`             | hors écriture du pôle E | lecture          | tête `08548cf37341` à 17 h 06 HNE ; relecture 17 h 07 HNE : `6190cc40809c` ; PR nº 38 |
| `feature/benex-pole-b-produit`             | Pôle B                  | pôle B seulement | encore absente du distant à 17 h 06 HNE                                               |
| `cursor/benex-pole-b-produit-c4ab`         | hors écriture du pôle E | lecture          | branche lue du pôle B à 17 h 06 HNE, tête `47b691e02208` ; PR nº 34                   |
| `feature/benex-pole-c-infra`               | Pôle C                  | pôle C seulement | encore absente du distant à 17 h 06 HNE                                               |
| `cursor/pole-c-infra-mobile-preprod`       | hors écriture du pôle E | lecture          | tête `6a2ae98fe415dade19f4ed71accb6050b38ec0d2` ; PR nº 28                            |
| `cursor/benex-pole-c-infra-ce58`           | hors écriture du pôle E | lecture          | tête `367c269f903e` à 17 h 06 HNE ; PR nº 29                                          |
| `codex/benex-coaching-35`                  | hors écriture du pôle E | lecture          | tête `9b26b75ecc21` à 17 h 06 HNE ; PR brouillon nº 32                                |
| `codex/benex-donnees-absentes`             | hors écriture du pôle E | lecture          | tête `f7bc620ce219` à 17 h 06 HNE ; PR brouillon nº 36                                |
| `codex/benex-parcours-espaces`             | hors écriture du pôle E | lecture          | tête `18c3a3b7c3b6` à 17 h 06 HNE ; PR brouillon nº 33                                |
| `codex/benex-specifications-scientifiques` | hors écriture du pôle E | lecture          | tête `3bed0316f198` à 17 h 06 HNE ; PR brouillon nº 35                                |
| `feature/benex-pole-d-qualite`             | Pôle D                  | pôle D seulement | encore absente du distant à 17 h 06 HNE                                               |
| `cursor/pole-d-qualite-securite-perf-d2c6` | hors écriture du pôle E | lecture          | tête `64e756e87f1815d4510973617da0638247a07c86` ; PR nº 27                            |
| `feature/benex-pole-e-operations`          | Pôle E                  | pôle E seulement | ne pas fusionner la pull request de ce lot                                            |
| `feature/challenges-and-recap`             | hors écriture des pôles | lecture          | tête `e40afc761d842e08488c746cfd5a69bbeefda728` après la PR nº 24                     |
| `main`                                     | hors écriture des pôles | lecture          | ne pas fusionner                                                                      |
| `gh-pages`                                 | hors écriture des pôles | lecture          | ne pas écraser                                                                        |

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

| PR    | Tête                                                    | Base                                       | État lu                                                                    | Propriétaire de suivi |
| ----- | ------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------- | --------------------- |
| nº 22 | `feature/grok-super-lab-a` (`8fa81acf`)                 | `feature/challenges-and-recap`             | ouverte, non fusionnée, `mergeable: true`, `unstable` ; CI non terminée    | A, E                  |
| nº 25 | `feature/benex-pole-e-operations` (`36862f44`)          | `feature/grok-super-lab-a`                 | ouverte, non fusionnée, `mergeable: true`, `unstable` ; CI non terminée    | E                     |
| nº 26 | `cursor/pole-a-moteurs-science` (`cc5dd697`)            | `feature/challenges-and-recap`             | ouverte ; `qualite` succès ; autres contrôles pas tous terminés            | A, E                  |
| nº 27 | `cursor/pole-d-qualite-securite-perf-d2c6` (`64e756e8`) | `feature/challenges-and-recap`             | ouverte ; contrôles pas terminés                                           | D, E                  |
| nº 28 | `cursor/pole-c-infra-mobile-preprod` (`6a2ae98f`)       | `feature/challenges-and-recap`             | ouverte ; préproduction Docker, santé, PWA ; contrôles en file ou en cours | C, E                  |
| nº 29 | `cursor/benex-pole-c-infra-ce58` (`367c269f`)           | `feature/grok-super-lab-a`                 | ouverte, `mergeable: true`, `unstable` ; tête relue à 17 h 06 HNE          | C, E                  |
| nº 30 | `feature/benex-revue-moteurs` (`9d416866`)              | `cursor/pole-a-moteurs-science`            | ouverte, non fusionnée ; tête relue `9d416866` à 16 h 56 HNE               | A, E                  |
| nº 37 | `feature/benex-tests-integration` (`5d9c517f`)          | `feature/grok-super-lab-a`                 | ouverte, `mergeable: true`, `unstable` ; tête relue à 16 h 41 HNE          | lecture E             |
| nº 38 | `feature/benex-reconciliation` (`6190cc40`)             | `feature/challenges-and-recap`             | ouverte, non fusionnée ; relecture 17 h 07 HNE : fusionnabilité `unknown`  | lecture E             |
| nº 32 | `codex/benex-coaching-35` (`9b26b75e`)                  | `cursor/benex-pole-c-infra-ce58`           | brouillon, ouverte, non fusionnée ; non inscrite comme livrée              | lecture E             |
| nº 33 | `codex/benex-parcours-espaces` (`18c3a3b7`)             | `feature/grok-super-lab-a`                 | brouillon, ouverte, non fusionnée ; non inscrite comme livrée              | lecture E             |
| nº 34 | `cursor/benex-pole-b-produit-c4ab` (`47b691e0`)         | `feature/grok-super-lab-a`                 | ouverte, non fusionnée, `mergeable: true`, `unstable` ; CI non terminée    | B, E                  |
| nº 35 | `codex/benex-specifications-scientifiques` (`3bed0316`) | `feature/benex-revue-moteurs`              | brouillon, ouverte, non fusionnée ; non inscrite comme livrée              | lecture E             |
| nº 36 | `codex/benex-donnees-absentes` (`f7bc620c`)             | `feature/benex-revue-moteurs`              | brouillon, ouverte, non fusionnée ; CI queued ; non inscrite comme livrée  | lecture E             |
| nº 23 | `docs/asset-value-assurance` (`3e142bc`)                | `main`                                     | brouillon, contrôles `qualite`, `postgres` et `parcours` en échec          | E, D                  |
| nº 18 | `cursor/benex-interface-claire-3ed8`                    | `cursor/benex-architecture-futuriste-3ed8` | ouverte, non fusionnée                                                     | B, E                  |
| nº 19 | `cursor/benex-moteur-entrainement-3ed8`                 | `cursor/benex-interface-claire-3ed8`       | ouverte, non fusionnée                                                     | A, B, E               |

La PR nº 24 est fusionnée. Elle n’est plus une tâche d’écriture. Son contenu se lit sur `e40afc7`.

## Règle de conflit

Si deux pôles doivent toucher le même fichier, le second attend la passation du premier dans `handover-log.md`. En cas de doute, le pôle E tranche l’ordre d’écriture. Il ne fusionne pas à la place du fondateur.
