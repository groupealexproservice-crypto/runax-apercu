# Propriété des tâches

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 17 HNE. Lot 3 : 19 h 40 HNE. Un seul pôle écrit une branche donnée. Les autres lisent, commentent dans leur passation, et n’écrasent pas. L’intégration suit `integration-rules.md` et n’est pas exécutée par le pôle E.

## Branches réservées

| Branche                                    | Propriétaire            | Droit d’écriture | Interdit                                                                                   |
| ------------------------------------------ | ----------------------- | ---------------- | ------------------------------------------------------------------------------------------ |
| `feature/grok-super-lab-a`                 | Pôle A                  | pôle A seulement | tête `089605c035ff` à 17 h 17 HNE ; relecture 17 h 18 HNE : `4b50826aa6c4`                 |
| `cursor/pole-a-moteurs-science`            | hors écriture du pôle E | lecture          | tête `cc5dd6979db66492897195e48b6967f41feb634e` ; PR nº 26                                 |
| `feature/benex-revue-moteurs`              | hors écriture du pôle E | lecture          | tête `9d4168668a72` à 17 h 17 HNE ; PR nº 30                                               |
| `feature/benex-revue-securite`             | hors écriture du pôle E | lecture          | tête `6c447b274076` à 17 h 17 HNE                                                          |
| `feature/benex-tests-integration`          | hors écriture du pôle E | lecture          | tête `5d9c517f2df7` à 17 h 17 HNE ; PR nº 37                                               |
| `feature/benex-reconciliation`             | hors écriture du pôle E | lecture          | tête `6190cc40809c` à 17 h 17 HNE ; PR nº 38                                               |
| `cursor/phase2-reconciliation-v2`          | cellule d’intégration   | lecture          | PR nº 40 fusionnée ; tête documentaire `5ed165bc`                                          |
| `cursor/phase2-integration-lot3`           | cellule d’intégration   | ce lot seulement | départ `e2ec3f66` ; merges PR nº 34, nº 37, nº 31 ; PR vers `feature/challenges-and-recap` |
| `cursor/phase2-parcours-securite`          | hors écriture de ce lot | lecture          | PR nº 41 ; tête `e39ad929d31b` ; ne pas écrire                                             |
| `feature/benex-pole-b-produit`             | Pôle B                  | pôle B seulement | encore absente du distant à 17 h 17 HNE                                                    |
| `cursor/benex-pole-b-produit-c4ab`         | hors écriture du pôle E | lecture          | branche lue du pôle B à 17 h 17 HNE, tête `89a3b9a1b550` ; PR nº 34                        |
| `feature/benex-pole-c-infra`               | Pôle C                  | pôle C seulement | encore absente du distant à 17 h 17 HNE                                                    |
| `cursor/pole-c-infra-mobile-preprod`       | hors écriture du pôle E | lecture          | tête `6a2ae98fe415dade19f4ed71accb6050b38ec0d2` ; PR nº 28                                 |
| `cursor/benex-pole-c-infra-ce58`           | hors écriture du pôle E | lecture          | tête `f32f00c87584` à 17 h 17 HNE ; PR nº 29                                               |
| `codex/benex-coaching-35`                  | hors écriture du pôle E | lecture          | tête `9b26b75ecc21` à 17 h 17 HNE ; PR brouillon nº 32                                     |
| `codex/benex-donnees-absentes`             | hors écriture du pôle E | lecture          | tête `f7bc620ce219` à 17 h 17 HNE ; PR brouillon nº 36                                     |
| `codex/benex-parcours-espaces`             | hors écriture du pôle E | lecture          | tête `18c3a3b7c3b6` à 17 h 17 HNE ; PR brouillon nº 33                                     |
| `codex/benex-specifications-scientifiques` | hors écriture du pôle E | lecture          | tête `3bed0316f198` à 17 h 17 HNE ; PR brouillon nº 35                                     |
| `feature/benex-pole-d-qualite`             | Pôle D                  | pôle D seulement | encore absente du distant à 17 h 17 HNE                                                    |
| `cursor/pole-d-qualite-securite-perf-d2c6` | hors écriture du pôle E | lecture          | tête `64e756e87f1815d4510973617da0638247a07c86` ; PR nº 27                                 |
| `feature/benex-pole-e-operations`          | Pôle E                  | pôle E seulement | ne pas fusionner la pull request de ce lot                                                 |
| `feature/challenges-and-recap`             | hors écriture des pôles | lecture          | tête `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` après la PR nº 22                          |
| `main`                                     | hors écriture des pôles | lecture          | ne pas fusionner                                                                           |
| `gh-pages`                                 | hors écriture des pôles | lecture          | ne pas écraser                                                                             |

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

| PR    | Tête                                                    | Base                                       | État lu                                                                   | Propriétaire de suivi |
| ----- | ------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------- | --------------------- |
| nº 22 | `feature/grok-super-lab-a` (`4b50826a`)                 | `feature/challenges-and-recap`             | fusionnée ; merge `e2ec3f66` ; CI de cette tête lue au vert               | A, E                  |
| nº 25 | `feature/benex-pole-e-operations` (`1040ddee`)          | `feature/grok-super-lab-a`                 | ouverte, non fusionnée                                                    | E                     |
| nº 26 | `cursor/pole-a-moteurs-science` (`cc5dd697`)            | `feature/challenges-and-recap`             | ouverte ; conflit réel relu le 26 décembre 2026 vers 19 h 40 HNE          | A, E                  |
| nº 27 | `cursor/pole-d-qualite-securite-perf-d2c6` (`64e756e8`) | `feature/challenges-and-recap`             | fusionnée                                                                 | D, E                  |
| nº 28 | `cursor/pole-c-infra-mobile-preprod` (`6a2ae98f`)       | `feature/challenges-and-recap`             | ouverte ; conflit `.dockerignore` ; pile parallèle à la PR nº 29          | C, E                  |
| nº 29 | `cursor/benex-pole-c-infra-ce58` (`f32f00c8`)           | `feature/grok-super-lab-a`                 | ouverte ; `f32f00c` déjà intégré dans la réconciliation précédente        | C, E                  |
| nº 30 | `feature/benex-revue-moteurs` (`9d416866`)              | `cursor/pole-a-moteurs-science`            | ouverte, non fusionnée ; attend la PR nº 26                               | A, E                  |
| nº 31 | `feature/benex-revue-securite` (`6c447b27`)             | `cursor/pole-d-qualite-securite-perf-d2c6` | ouverte ; contenu intégré dans le lot 3 seulement                         | lecture               |
| nº 37 | `feature/benex-tests-integration` (`5d9c517f`)          | `feature/grok-super-lab-a`                 | ouverte ; contenu intégré dans le lot 3 seulement                         | lecture E             |
| nº 38 | `feature/benex-reconciliation` (`6190cc40`)             | `feature/challenges-and-recap`             | fusionnée                                                                 | lecture E             |
| nº 32 | `codex/benex-coaching-35` (`9b26b75e`)                  | `cursor/benex-pole-c-infra-ce58`           | brouillon, ouverte, non fusionnée ; non inscrite comme livrée             | lecture E             |
| nº 33 | `codex/benex-parcours-espaces` (`653e2378`)             | `feature/grok-super-lab-a`                 | brouillon, ouverte, non fusionnée ; non inscrite comme livrée             | lecture E             |
| nº 34 | `cursor/benex-pole-b-produit-c4ab` (`89a3b9a1`)         | `feature/grok-super-lab-a`                 | ouverte ; contenu intégré dans le lot 3 seulement                         | B, E                  |
| nº 41 | `cursor/phase2-parcours-securite` (`e39ad929`)          | `feature/challenges-and-recap`             | ouverte ; `dirty` ; autre chantier ; branche non touchée                  | lecture               |
| nº 35 | `codex/benex-specifications-scientifiques` (`3bed0316`) | `feature/benex-revue-moteurs`              | brouillon, ouverte, non fusionnée ; non inscrite comme livrée             | lecture E             |
| nº 36 | `codex/benex-donnees-absentes` (`f7bc620c`)             | `feature/benex-revue-moteurs`              | brouillon, ouverte, non fusionnée ; CI queued ; non inscrite comme livrée | lecture E             |
| nº 23 | `docs/asset-value-assurance` (`3e142bc`)                | `main`                                     | brouillon, contrôles `qualite`, `postgres` et `parcours` en échec         | E, D                  |
| nº 18 | `cursor/benex-interface-claire-3ed8`                    | `cursor/benex-architecture-futuriste-3ed8` | ouverte, non fusionnée                                                    | B, E                  |
| nº 19 | `cursor/benex-moteur-entrainement-3ed8`                 | `cursor/benex-interface-claire-3ed8`       | ouverte, non fusionnée                                                    | A, B, E               |

La PR nº 24 est fusionnée. Elle n’est plus une tâche d’écriture. Son contenu se lit sur `e40afc7`.

## Règle de conflit

Si deux pôles doivent toucher le même fichier, le second attend la passation du premier dans `handover-log.md`. En cas de doute, le pôle E tranche l’ordre d’écriture. Il ne fusionne pas à la place du fondateur.
