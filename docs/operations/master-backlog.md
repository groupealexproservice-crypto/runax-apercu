# Backlog maître

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 06 HNE. Les estimations de valorisation restent dans `docs/valuation/`. Elles ne sont pas des tâches terminées. 125 000 $ et 213 750 $ restent distincts. 500 000 $ reste une cible.

Légende : `P0` bloque la coordination ou la mise en ligne. `ouvert` n’est pas commencé dans ce registre. `en_cours` a une session observée. `fait` a une preuve dans ce lot. `bloque` attend une décision, un accès ou une autre branche.

## P0 — Coordination

| Id        | Tâche                                                                                                           | Pôle      | État     | Preuve ou dépendance                                                                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------------- | --------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E-P0-01   | Créer `docs/operations/` et les dix registres                                                                   | E         | fait     | ce dossier, branche `feature/benex-pole-e-operations`                                                                                                                   |
| E-P0-02   | Nommer les cinq pôles, missions, branches et dépendances                                                        | E         | fait     | `agent-registry.md`, `task-ownership.md`, `dependency-map.md`                                                                                                           |
| E-P0-03   | Consigner PR nº 24 et les pull requests encore ouvertes, sans fusion                                            | E         | fait     | `handover-log.md`, `dependency-map.md`                                                                                                                                  |
| E-P0-04   | Garder 125 000 $ et 213 750 $ comme deux estimations internes distinctes                                        | E         | fait     | `architecture-decisions.md`                                                                                                                                             |
| E-P0-05   | Ouvrir une pull request de `feature/benex-pole-e-operations` vers `feature/grok-super-lab-a`, sans la fusionner | E         | fait     | PR nº 25 ouverte, non fusionnée                                                                                                                                         |
| ALL-P0-01 | Lire `docs/operations/` avant d’écrire, puis déposer une passation                                              | A B C D E | ouvert   | `handover-log.md`                                                                                                                                                       |
| E-P0-06   | Relire la CI de la PR nº 25 ; corriger seulement en cas d’échec                                                 | E         | en_cours | tête `36862f44` à 17 h 06 HNE : `qualite`, `postgres` et `parcours` queued ; Cursor Approval et Cursor Security `in_progress` ; aucun échec lu ; CI GitHub non terminée |
| E-P0-08   | Consolider les trois sources de valorisation sans additionner les estimations                                   | E         | fait     | `docs/valuation/consolidation-sources.md`                                                                                                                               |
| E-P0-07   | Écrire la règle d’intégration sans intégrer                                                                     | E         | fait     | `integration-rules.md`                                                                                                                                                  |

## Pôles — missions encore ouvertes

| Id   | Tâche                                                                                                              | Pôle | État     | Dépendance                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ---- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Poursuivre l’architecture et les huit moteurs, sans les déclarer terminés                                          | A    | en_cours | aucun moteur déclaré terminé ; PR nº 26 ouverte ; pôle A `RUNNING` à 17 h 06 HNE, tête encore `8fa81acf`                                            |
| A-02 | Réconcilier `feature/grok-super-lab-a` et `feature/challenges-and-recap` (`e40afc7`) sans écraser l’un par l’autre | A, E | en_cours | 17 h 06 HNE : A à `8fa81acf` ; PR nº 22 ouverte ; pôle E n’a pas fusionné                                                                           |
| A-03 | Traiter le 404 blanc signalé pour un membre ordinaire sur `/administration` et `/administration/valorisation`      | A, D | en_cours | Playwright lu sur `3fe8e66` : 4 réussis, bureau et mobile ; pôle E n’a pas rejoué le parcours                                                       |
| A-04 | Revue des moteurs : données manquantes, bilan futur, totaux du hub                                                 | A    | en_cours | PR nº 30 ouverte, non fusionnée ; `feature/benex-revue-moteurs` à `9d4168668a72` ; revue scientifique terminée à 16 h 41 HNE                        |
| B-01 | Créer `feature/benex-pole-b-produit` et livrer le produit web, l’expérience et les espaces professionnels          | B    | en_cours | `cursor/benex-pole-b-produit-c4ab` à `47b691e02208` à 17 h 06 HNE ; PR nº 34 ouverte, non fusionnée ; pôle B `RUNNING`                              |
| B-02 | Applications mobiles natives                                                                                       | B    | bloque   | aucun projet iOS ou Android dans ce dépôt ; comptes de publication non ouverts ici                                                                  |
| C-01 | Documenter hébergement, intégrations, préproduction                                                                | C    | en_cours | `cursor/benex-pole-c-infra-ce58` à `367c269f` à 17 h 06 HNE ; PR nº 29 ouverte, non fusionnée ; pôle C terminé à 17 h 03 HNE                        |
| C-02 | Mise en production sur `runax.ca`                                                                                  | C    | bloque   | `runax.ca` sert encore Shopify à 15 h 59 HNE ; DNS, dépense et déploiement interdits sans décision du fondateur ; contrôles obligatoires non réunis |
| C-03 | Abonnements et paiements réels                                                                                     | C    | bloque   | checkout fermé ; décision du fondateur requise                                                                                                      |
| D-01 | Tests, sécurité, performances, anomalies                                                                           | D    | en_cours | aucune branche lue à 17 h 06 HNE ; PR nº 27 ouverte sur `cursor/pole-d-qualite-securite-perf-d2c6` ; transcript arrêté à 16 h 49 HNE                |
| D-02 | Rejouer les contrôles obligatoires avant toute mise en ligne                                                       | D    | ouvert   | CI de la PR nº 23 en échec ; CI de la PR nº 25 non terminée à 17 h 06 HNE                                                                           |
| E-01 | Tenir le patrimoine : propriété intellectuelle, documentation, valorisation sans fusionner les estimations         | E    | en_cours | inventaire : `patrimoine-inventaire.md` ; titulaire toujours non établi ; le pôle E ne le choisit pas                                               |
| E-02 | Vérifier le contrôle programmé toutes les cinq minutes, avec preuves de passage, de reprise et d’anti-doublon      | E    | en_cours | passages déjà consignés jusqu’à 17 h 06 HNE ; surveillance non déclarée vérifiée au-delà des passages lus                                           |

## Hors production tant que ceci reste vrai

- `runax.ca` répond encore 200 avec des en-têtes et un CDN Shopify (revérifié le 26 décembre 2026 à 15 h 59 HNE).
- Les huit moteurs ne sont pas terminés.
- Le checkout Shopify reste fermé.
- Aucune mise en production avec une anomalie bloquante ou un contrôle obligatoire en échec.
- 500 000 $ CA est une cible stratégique, pas une valeur acquise.
