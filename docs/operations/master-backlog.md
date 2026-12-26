# Backlog maître

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture : 15 h 44 HNE. Les estimations de valorisation restent dans `docs/valuation/`. Elles ne sont pas des tâches terminées.

Légende : `P0` bloque la coordination ou la mise en ligne. `ouvert` n’est pas commencé dans ce registre. `en_cours` a une session observée. `fait` a une preuve dans ce lot. `bloque` attend une décision, un accès ou une autre branche.

## P0 — Coordination

| Id        | Tâche                                                                                                           | Pôle      | État     | Preuve ou dépendance                                                                           |
| --------- | --------------------------------------------------------------------------------------------------------------- | --------- | -------- | ---------------------------------------------------------------------------------------------- |
| E-P0-01   | Créer `docs/operations/` et les dix registres                                                                   | E         | fait     | ce dossier, branche `feature/benex-pole-e-operations`                                          |
| E-P0-02   | Nommer les cinq pôles, missions, branches et dépendances                                                        | E         | fait     | `agent-registry.md`, `task-ownership.md`, `dependency-map.md`                                  |
| E-P0-03   | Consigner PR nº 24 et les pull requests encore ouvertes, sans fusion                                            | E         | fait     | `handover-log.md`, `dependency-map.md`                                                         |
| E-P0-04   | Garder 125 000 $ et 213 750 $ comme deux estimations internes distinctes                                        | E         | fait     | `architecture-decisions.md`                                                                    |
| E-P0-05   | Ouvrir une pull request de `feature/benex-pole-e-operations` vers `feature/grok-super-lab-a`, sans la fusionner | E         | fait     | PR nº 25 ouverte, non fusionnée                                                                |
| ALL-P0-01 | Lire `docs/operations/` avant d’écrire, puis déposer une passation                                              | A B C D E | ouvert   | `handover-log.md`                                                                              |
| E-P0-06   | Relire la CI de la PR nº 25 ; corriger seulement en cas d’échec                                                 | E         | en_cours | tête `11ca9704` : `qualite` succès ; `postgres` et `parcours` encore en cours ; aucun échec lu |
| E-P0-08   | Consolider les trois sources de valorisation sans additionner les estimations                                   | E         | fait     | `docs/valuation/consolidation-sources.md`                                                      |
| E-P0-07   | Écrire la règle d’intégration sans intégrer                                                                     | E         | fait     | `integration-rules.md`                                                                         |

## Pôles — missions encore ouvertes

| Id   | Tâche                                                                                                                          | Pôle | État     | Dépendance                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | ---- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Poursuivre l’architecture et les huit moteurs, sans les déclarer terminés                                                      | A    | en_cours | session A observée ; moteurs `termine: false` sur `ded0c00`                                                                                         |
| A-02 | Réconcilier `feature/grok-super-lab-a` (`ded0c00`) et `feature/challenges-and-recap` (`e40afc7`) sans écraser l’un par l’autre | A, E | bloque   | relu à 15 h 44 HNE : PR nº 22 `mergeable: false`, `dirty` ; `feature/grok-super-lab-a` encore `ded0c00`                                             |
| B-01 | Créer `feature/benex-pole-b-produit` et livrer le produit web, l’expérience et les espaces professionnels                      | B    | en_cours | branche encore non poussée à 15 h 44 HNE                                                                                                            |
| B-02 | Applications mobiles natives                                                                                                   | B    | bloque   | aucun projet iOS ou Android dans ce dépôt ; comptes de publication non ouverts ici                                                                  |
| C-01 | Créer `feature/benex-pole-c-infra` ; documenter hébergement, intégrations, préproduction                                       | C    | en_cours | branche encore non poussée à 15 h 44 HNE                                                                                                            |
| C-02 | Mise en production sur `runax.ca`                                                                                              | C    | bloque   | `runax.ca` sert encore Shopify ; DNS, dépense et déploiement interdits sans décision du fondateur ; contrôles obligatoires non réunis               |
| C-03 | Abonnements et paiements réels                                                                                                 | C    | bloque   | paiement fermé ; décision du fondateur requise                                                                                                      |
| D-01 | Créer `feature/benex-pole-d-qualite` ; tests, sécurité, performances, anomalies                                                | D    | en_cours | branche encore non poussée à 15 h 44 HNE                                                                                                            |
| D-02 | Rejouer les contrôles obligatoires avant toute mise en ligne                                                                   | D    | ouvert   | CI de la PR nº 23 en échec ; PR nº 22 en conflit                                                                                                    |
| E-01 | Tenir le patrimoine : propriété intellectuelle, documentation, valorisation sans fusionner les estimations                     | E    | en_cours | inventaire : `patrimoine-inventaire.md` ; titulaire toujours non établi                                                                             |
| E-02 | Vérifier le contrôle programmé toutes les cinq minutes, avec preuves de passage, de reprise et d’anti-doublon                  | E    | en_cours | passage consigné à 15 h 47 min 15 s HNE ; surveillance non déclarée vérifiée au-delà de ce passage ; `get-automation` inaccessible depuis cet agent |

## Hors production tant que ceci reste vrai

- `runax.ca` répond `powered-by: Shopify` (revérifié le 26 décembre 2026 à 15 h 42 HNE).
- Les huit moteurs ne sont pas terminés.
- Aucune mise en production avec une anomalie bloquante ou un contrôle obligatoire en échec.
- 500 000 $ CA est une cible stratégique, pas une valeur acquise.
