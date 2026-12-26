# Registre des agents et des pôles

Mémoire commune de BENEX ATHLETIC. Lecteurs prévus : Grok, Claude, ChatGPT et tout agent qui reprend le travail. Ce fichier nomme les pôles, les missions et les branches. Il ne déclare actif que ce qui a été observé.

Relevé initial : 26 décembre 2026, 15 h 42 HNE. Relecture des branches : 15 h 44 HNE. Dépôt : `groupealexproservice-crypto/runax-apercu`.

## Règle de lecture

- Un pôle est une mission. Un agent n’est inscrit comme observé que si un identifiant de session a été lu.
- `RUNNING` signifie qu’une session était en cours au relevé. Cela ne prouve pas qu’une branche, un commit ou une pull request existe déjà.
- Les branches `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` étaient absentes du dépôt distant à 15 h 42 HNE et encore non poussées à 15 h 44 HNE.
- Aucune session Claude ni ChatGPT n’a été observée dans la liste des agents cloud de cet environnement. Des branches historiques `claude/*` et `codex/*` existent ; elles ne sont pas des agents actifs.
- Quinze agents théoriquement disponibles ne sont pas quinze agents opérationnels. Ce registre ne compte que les sessions lues.

## Cinq pôles

| Pôle                                      | Mission                                                                                          | Branche                           | Point de départ                                  | Session observée                                                                                                 | État de la branche au relevé                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| A — Architecture et intelligence sportive | Architecture centrale, huit moteurs, intelligence artificielle, validation scientifique          | `feature/grok-super-lab-a`        | déjà en cours                                    | `bc-3ef4c87e-2ba0-5f51-b856-be4c15cb4f84`, `RUNNING`, nom « BENEX ATHLETIC — moteur Performance Lab, équipe A »  | présente, tête `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338` |
| B — Construction du produit               | Plateforme web, applications mobiles, expérience utilisateur, espaces professionnels             | `feature/benex-pole-b-produit`    | à créer depuis `ded0c00` sauf consigne contraire | `bc-e7b49bc6-fc01-5606-a625-d4b83727c4ab`, `RUNNING`, nom « BENEX ATHLETIC — pôle B produit »                    | absente du distant                                        |
| C — Infrastructure et commercialisation   | Hébergement, intégrations externes, abonnements et paiements, préproduction et production        | `feature/benex-pole-c-infra`      | à créer depuis `ded0c00` sauf consigne contraire | `bc-8c6ac24d-717d-5be7-ba0c-002979dace58`, `RUNNING`, nom « BENEX ATHLETIC — pôle C infrastructure et commerce » | absente du distant                                        |
| D — Qualité et sécurité                   | Tests automatisés, cybersécurité, performances, correction des anomalies                         | `feature/benex-pole-d-qualite`    | à créer depuis `ded0c00` sauf consigne contraire | `bc-9d9f0da0-c49c-5ebc-b389-6bd51f5691a0`, `RUNNING`, nom « BENEX ATHLETIC — pôle D qualité et sécurité »        | absente du distant                                        |
| E — Coordination et patrimoine            | Mémoire collective, coordination GitHub, propriété intellectuelle, documentation et valorisation | `feature/benex-pole-e-operations` | `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338`       | `bc-4bc2c7dd-c725-5d6a-ae19-e3cbdeed37a0`, `RUNNING`, nom « BENEX ATHLETIC — pôle E coordination et patrimoine » | poussée, tête `de461f14`, PR nº 25 ouverte                |

Le pôle A porte les huit moteurs. Sur `ded0c00`, `docs/intelligence-moteurs.md` les décrit tous avec `termine: false`.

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
