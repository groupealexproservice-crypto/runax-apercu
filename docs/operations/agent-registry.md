# Registre des agents et des pôles

Mémoire commune de BENEX ATHLETIC. Lecteurs prévus : Grok, Claude, ChatGPT et tout agent qui reprend le travail. Ce fichier nomme les pôles, les missions et les branches. Il ne déclare actif que ce qui a été observé.

Relevé initial : 26 décembre 2026, 15 h 42 HNE. Relecture des branches : 15 h 44 HNE. Contrôle : 15 h 54 HNE. Relecture de cet agent : 15 h 56 HNE. Contrôle : 16 h 04 HNE. Relecture de cet agent : 16 h 05 HNE. Contrôle : 16 h 13 HNE. Contrôle : 16 h 16 HNE. Contrôle : 16 h 27 HNE. Contrôle : 16 h 31 HNE. Contrôle : 16 h 33 HNE. Contrôle : 16 h 41 HNE. Contrôle : 16 h 44 HNE. Contrôle : 16 h 50 HNE. Contrôle : 16 h 56 HNE. Contrôle : 17 h 02 HNE. Relecture de cet agent : 17 h 04 HNE. Contrôle : 17 h 06 HNE. Relecture de cet agent : 17 h 07 HNE. Contrôle : 17 h 17 HNE. Relecture de cet agent : 17 h 18 HNE. Reprise : 31 décembre 2026, 10 h 05 HNE. Relecture : 10 h 16 HNE. Relecture : 10 h 26 HNE. Relecture : 10 h 33 HNE. Dépôt : `groupealexproservice-crypto/runax-apercu`.

## Règle de lecture

- Un pôle est une mission. Un agent n’est inscrit comme observé que si un identifiant de session a été lu.
- `RUNNING` signifie qu’une session était en cours au relevé. Cela ne prouve pas qu’une branche, un commit ou une pull request existe déjà.
- Les branches `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` étaient absentes du dépôt distant à 15 h 42 HNE, encore non poussées à 15 h 44 HNE, encore absentes aux contrôles de 15 h 54 HNE et 16 h 04 HNE, encore absentes au contrôle de 16 h 13 HNE, encore absentes au contrôle de 16 h 16 HNE, encore absentes au contrôle de 16 h 27 HNE, encore absentes au contrôle de 16 h 31 HNE, encore absentes au contrôle de 16 h 33 HNE, encore absentes au contrôle de 16 h 41 HNE, encore absentes au contrôle de 16 h 44 HNE, encore absentes au contrôle de 16 h 50 HNE, encore absentes au contrôle de 16 h 56 HNE, encore absentes au contrôle de 17 h 02 HNE, encore absentes au contrôle de 17 h 06 HNE, encore absentes au contrôle de 17 h 17 HNE, et encore absentes à la reprise du 31 décembre 2026 à 10 h 05 HNE.
- Au contrôle de 16 h 04 HNE, le pôle C travaillait sur `cursor/benex-pole-c-infra-ce58`, pas sur `feature/benex-pole-c-infra`.
- Au contrôle de 16 h 13 HNE, le pôle B travaillait sur `cursor/benex-pole-b-produit-c4ab`, pas sur `feature/benex-pole-b-produit`.
- Aucune session Claude ni ChatGPT n’a été observée dans la liste des agents cloud de cet environnement, y compris à la reprise du 31 décembre 2026. Des branches `claude/*`, `chatgpt/*`, `codex/*` et `dot/*` existent ; elles ne sont pas des agents actifs dans cette liste.
- Au contrôle de 16 h 16 HNE, quatre branches `codex/benex-*` étaient présentes sur le distant. Aucune session ChatGPT n’était lue dans la liste cloud. Ces branches ne sont pas déclarées livrées.
- Quinze agents théoriquement disponibles ne sont pas quinze agents opérationnels. Ce registre ne compte que les sessions lues.

## Cinq pôles

| Pôle                                      | Mission                                                                                          | Branche                           | Point de départ                                  | Session observée                                                                                   | État de la branche au relevé                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A — Architecture et intelligence sportive | Architecture centrale, huit moteurs, intelligence artificielle, validation scientifique          | `feature/grok-super-lab-a`        | déjà en cours                                    | `bc-3ef4c87e-2ba0-5f51-b856-be4c15cb4f84`, `RUNNING` à la reprise du 31 décembre 2026, 10 h 05 HNE | tête `7a82bd71ad42` à 10 h 41 HNE ; PR nº 22 lue fusionnée le 26 décembre à 18 h 55 HNE                            |
| B — Construction du produit               | Plateforme web, applications mobiles, expérience utilisateur, espaces professionnels             | `feature/benex-pole-b-produit`    | à créer depuis `ded0c00` sauf consigne contraire | `bc-e7b49bc6-fc01-5606-a625-d4b83727c4ab`, `RUNNING` à la reprise du 31 décembre 2026, 10 h 05 HNE | `cursor/benex-pole-b-produit-c4ab` à `6b1808c9e9b4` à 10 h 41 HNE ; conflit A+B encore lu, examen par B non conclu |
| C — Infrastructure et commercialisation   | Hébergement, intégrations externes, abonnements et paiements, préproduction et production        | `feature/benex-pole-c-infra`      | à créer depuis `ded0c00` sauf consigne contraire | `bc-8c6ac24d-717d-5be7-ba0c-002979dace58`, `RUNNING` à 10 h 05 HNE ; `IDLE` à 10 h 08 HNE          | `cursor/benex-pole-c-infra-ce58` à `d662ff85a369` à 10 h 41 HNE ; PR nº 29 ouverte                                 |
| D — Qualité et sécurité                   | Tests automatisés, cybersécurité, performances, correction des anomalies                         | `feature/benex-pole-d-qualite`    | à créer depuis `ded0c00` sauf consigne contraire | `bc-9d9f0da0-c49c-5ebc-b389-6bd51f5691a0`, `RUNNING` à la reprise du 31 décembre 2026, 10 h 05 HNE | aucune branche lue                                                                                                 |
| E — Coordination et patrimoine            | Mémoire collective, coordination GitHub, propriété intellectuelle, documentation et valorisation | `feature/benex-pole-e-operations` | `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338`       | `bc-4bc2c7dd-c725-5d6a-ae19-e3cbdeed37a0`, `RUNNING` à la reprise du 31 décembre 2026              | tête de départ `30c607925e3c67c675900a9102ba78145e4b7ce8`, PR nº 25 ouverte                                        |

Le pôle A porte les huit moteurs. Sur `ded0c00`, `docs/intelligence-moteurs.md` les décrit tous avec `termine: false`. Aucun moteur n’est déclaré terminé dans ce registre.

## Sessions observées hors des cinq pôles

Contrôle de 17 h 17 HNE. Le pôle E ne fait pas leur travail et n’écrit pas sur leurs branches.

| Identifiant                               | Nom lu                                               | État lu à 17 h 17 HNE  | Branche lue                                        |
| ----------------------------------------- | ---------------------------------------------------- | ---------------------- | -------------------------------------------------- |
| `bc-f8d5415a-a309-5727-b0c7-6efd43a9d0c4` | BENEX ATHLETIC — tests d’intégration et régression   | terminée               | `feature/benex-tests-integration` à `5d9c517f2df7` |
| `bc-3b53f31b-960f-5b0a-9615-3328cf33e98d` | BENEX ATHLETIC — réconciliation des branches         | terminée à 17 h 15 HNE | `feature/benex-reconciliation` à `6190cc40809c`    |
| `bc-9720076c-04f2-5d23-9b76-f9970e111a9b` | BENEX ATHLETIC — revue scientifique des huit moteurs | terminée               | `feature/benex-revue-moteurs` à `9d4168668a72`     |
| `bc-c16a22a7-60b0-53ec-a910-9e0a2dce2516` | BENEX ATHLETIC — revue sécurité et régression        | terminée               | `feature/benex-revue-securite` à `6c447b274076`    |

## Branches observées, non modifiées par le pôle E

| Branche                                    | Tête lue                                   | Heure                         |
| ------------------------------------------ | ------------------------------------------ | ----------------------------- |
| `cursor/pole-a-moteurs-science`            | `cc5dd6979db66492897195e48b6967f41feb634e` | 15 h 54 HNE                   |
| `cursor/pole-d-qualite-securite-perf-d2c6` | `64e756e87f1815d4510973617da0638247a07c86` | 15 h 54 HNE                   |
| `cursor/benex-pole-c-infra-ce58`           | `812a1e94992d`                             | 31 décembre 2026, 10 h 08 HNE |
| `cursor/benex-pole-b-produit-c4ab`         | `f27e7b6dba38`                             | 31 décembre 2026, 10 h 10 HNE |
| `feature/grok-super-lab-a`                 | `9f85a63cf453`                             | 31 décembre 2026, 10 h 25 HNE |
| `cursor/benex-pole-b-produit-c4ab`         | `d938f39024b4`                             | 31 décembre 2026, 10 h 25 HNE |
| `cursor/benex-pole-c-infra-ce58`           | `e9f66a0cdc46`                             | 31 décembre 2026, 10 h 25 HNE |
| `feature/benex-revue-moteurs`              | `9d4168668a72`                             | 17 h 17 HNE                   |
| `feature/benex-revue-securite`             | `6c447b274076`                             | 17 h 17 HNE                   |
| `feature/benex-tests-integration`          | `5d9c517f2df7`                             | 17 h 17 HNE                   |
| `feature/benex-reconciliation`             | `6190cc40809c`                             | 17 h 17 HNE                   |
| `feature/grok-super-lab-a`                 | `089605c035ff`                             | 17 h 17 HNE                   |
| `feature/grok-super-lab-a`                 | `abcdc01f2828`                             | 31 décembre 2026, 10 h 16 HNE |
| `feature/challenges-and-recap`             | `e2ec3f66f3c1`                             | 31 décembre 2026, 10 h 05 HNE |
| `codex/benex-coaching-35`                  | `9b26b75ecc21`                             | 31 décembre 2026, 10 h 05 HNE |
| `codex/benex-donnees-absentes`             | `f7bc620ce219`                             | 31 décembre 2026, 10 h 05 HNE |
| `codex/benex-parcours-espaces`             | `653e2378b1c2`                             | 31 décembre 2026, 10 h 05 HNE |
| `codex/benex-specifications-scientifiques` | `3bed0316f198`                             | 31 décembre 2026, 10 h 05 HNE |
| `codex/ip-fonts-notices-2027`              | `95b049c9`                                 | 31 décembre 2026, 10 h 07 HNE |
| `feature/claude-runax-candidat-2027`       | `40e88079bf2d`                             | 31 décembre 2026, 10 h 07 HNE |
| `chatgpt/master-blueprint-2027`            | `0a64dfa3`                                 | 31 décembre 2026, 10 h 07 HNE |
| `chatgpt/coordination-execution-2027`      | `852f4269`                                 | 31 décembre 2026, 10 h 07 HNE |

## Sessions inactives observées

Ces sessions étaient `IDLE` au relevé. Elles ne sont pas des pôles en production.

| Identifiant                               | Nom lu                     | Branche lue                        |
| ----------------------------------------- | -------------------------- | ---------------------------------- |
| `bc-01a28be7-e23a-74b2-bcaf-f1014f333ed8` | BENEX ATHLETIC handover    | `cursor/benex-second-facteur-3ed8` |
| `bc-41c104aa-8f13-56bc-84e9-f8c5c36d7799` | computerUseV2              | aucune                             |
| `bc-0cb167fc-a299-5650-bb48-2776fec93a83` | Travail Claude interrompu  | aucune                             |
| `bc-26a6dd18-b21c-54a7-a9af-01d9e04076a2` | Cartographie architecture  | aucune                             |
| `bc-f2bd20d5-c466-5a37-8c7f-e7a35b8e48fe` | Données et stockages       | aucune                             |
| `bc-2dd15595-e6f7-582e-a3a7-10410e7105ca` | Coaching et connecteurs    | aucune                             |
| `bc-5025e310-bbfe-5f1c-895f-18ef1c207a07` | Analyse sportive existante | aucune                             |

Aucune session dont la source était `automations` n’apparaissait dans cette liste.

## Interdits communs

Aucun pôle ne pousse sur `feature/grok-super-lab-a`, `feature/challenges-and-recap`, `main` ou `gh-pages`, sauf instruction contraire écrite du fondateur. Aucun pôle n’écrase une autre branche. Aucun pôle ne modifie `runax.ca`, ne déploie, n’encaisse un paiement réel, ne dépense, ne place un secret dans le dépôt et ne supprime des données.

## Transmission

Chaque pôle écrit son résultat dans `handover-log.md`, met à jour `task-ownership.md` et `master-backlog.md`, puis ouvre une pull request depuis sa branche. Le détail du mécanisme est dans `handover-log.md`. L’ordre d’intégration, les conflits et les contrôles obligatoires sont dans `integration-rules.md`. Le pôle E n’intègre pas.
