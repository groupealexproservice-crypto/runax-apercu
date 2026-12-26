# Backlog maître

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 16 h 13 HNE. Les estimations de valorisation restent dans `docs/valuation/`. Elles ne sont pas des tâches terminées. 125 000 $ et 213 750 $ restent distincts. 500 000 $ reste une cible.

Légende : `P0` bloque la coordination ou la mise en ligne. `ouvert` n’est pas commencé dans ce registre. `en_cours` a une session observée. `fait` a une preuve dans ce lot. `bloque` attend une décision, un accès ou une autre branche.

## P0 — Coordination

| Id        | Tâche                                                                                                           | Pôle      | État     | Preuve ou dépendance                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------- | --------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E-P0-01   | Créer `docs/operations/` et les dix registres                                                                   | E         | fait     | ce dossier, branche `feature/benex-pole-e-operations`                                                                                                      |
| E-P0-02   | Nommer les cinq pôles, missions, branches et dépendances                                                        | E         | fait     | `agent-registry.md`, `task-ownership.md`, `dependency-map.md`                                                                                              |
| E-P0-03   | Consigner PR nº 24 et les pull requests encore ouvertes, sans fusion                                            | E         | fait     | `handover-log.md`, `dependency-map.md`                                                                                                                     |
| E-P0-04   | Garder 125 000 $ et 213 750 $ comme deux estimations internes distinctes                                        | E         | fait     | `architecture-decisions.md`                                                                                                                                |
| E-P0-05   | Ouvrir une pull request de `feature/benex-pole-e-operations` vers `feature/grok-super-lab-a`, sans la fusionner | E         | fait     | PR nº 25 ouverte, non fusionnée                                                                                                                            |
| ALL-P0-01 | Lire `docs/operations/` avant d’écrire, puis déposer une passation                                              | A B C D E | ouvert   | `handover-log.md`                                                                                                                                          |
| E-P0-06   | Relire la CI de la PR nº 25 ; corriger seulement en cas d’échec                                                 | E         | en_cours | tête `0abfe789` à 16 h 13 HNE : `qualite`, `postgres` et `parcours` queued ; Cursor Approval et Cursor Security neutral ; aucun échec lu ; CI non terminée |
| E-P0-08   | Consolider les trois sources de valorisation sans additionner les estimations                                   | E         | fait     | `docs/valuation/consolidation-sources.md`                                                                                                                  |
| E-P0-07   | Écrire la règle d’intégration sans intégrer                                                                     | E         | fait     | `integration-rules.md`                                                                                                                                     |

## Pôles — missions encore ouvertes

| Id   | Tâche                                                                                                              | Pôle | État     | Dépendance                                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ---- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Poursuivre l’architecture et les huit moteurs, sans les déclarer terminés                                          | A    | en_cours | aucun moteur déclaré terminé ; PR nº 26 ouverte ; pôle A terminé à 16 h 13 HNE après `150133d0`                                                                |
| A-02 | Réconcilier `feature/grok-super-lab-a` et `feature/challenges-and-recap` (`e40afc7`) sans écraser l’un par l’autre | A, E | en_cours | 16 h 13 HNE : A à `150133d0` ; PR nº 22 ouverte, non fusionnée ; CI de `150133d` non terminée ; pôle E n’a pas fusionné                                        |
| A-03 | Traiter le 404 blanc signalé pour un membre ordinaire sur `/administration` et `/administration/valorisation`      | A, D | en_cours | commit `150133d0` : « Afficher la page introuvable quand un membre ouvre l’administration » ; CI non terminée ; pôle E n’a pas revérifié la page               |
| A-04 | Revue des moteurs : données manquantes, bilan futur, totaux du hub                                                 | A    | en_cours | PR nº 30 ouverte, non fusionnée ; `feature/benex-revue-moteurs` à `bdbe6eacf0bf` à 16 h 13 HNE                                                                 |
| B-01 | Créer `feature/benex-pole-b-produit` et livrer le produit web, l’expérience et les espaces professionnels          | B    | en_cours | le pôle B travaille sur `cursor/benex-pole-b-produit-c4ab` à `8254904fb318` ; PR nº 34 ouverte ; branche prévue encore absente à 16 h 13 HNE                   |
| B-02 | Applications mobiles natives                                                                                       | B    | bloque   | aucun projet iOS ou Android dans ce dépôt ; comptes de publication non ouverts ici                                                                             |
| C-01 | Documenter hébergement, intégrations, préproduction                                                                | C    | en_cours | le pôle C travaille sur `cursor/benex-pole-c-infra-ce58` à `ff5cd74ac295` ; branche prévue encore absente ; PR nº 29 ouverte ; CI non terminée                 |
| C-02 | Mise en production sur `runax.ca`                                                                                  | C    | bloque   | `runax.ca` sert encore Shopify à 15 h 59 HNE ; DNS, dépense et déploiement interdits sans décision du fondateur ; contrôles obligatoires non réunis            |
| C-03 | Abonnements et paiements réels                                                                                     | C    | bloque   | checkout fermé ; décision du fondateur requise                                                                                                                 |
| D-01 | Tests, sécurité, performances, anomalies                                                                           | D    | en_cours | `feature/benex-pole-d-qualite` encore absente à 16 h 13 HNE ; aucune branche lue sur l’agent ; PR nº 27 ouverte sur `cursor/pole-d-qualite-securite-perf-d2c6` |
| D-02 | Rejouer les contrôles obligatoires avant toute mise en ligne                                                       | D    | ouvert   | CI de la PR nº 23 en échec ; CI de la PR nº 25 non terminée à 16 h 13 HNE                                                                                      |
| E-01 | Tenir le patrimoine : propriété intellectuelle, documentation, valorisation sans fusionner les estimations         | E    | en_cours | inventaire : `patrimoine-inventaire.md` ; titulaire toujours non établi ; le pôle E ne le choisit pas                                                          |
| E-02 | Vérifier le contrôle programmé toutes les cinq minutes, avec preuves de passage, de reprise et d’anti-doublon      | E    | en_cours | passages déjà consignés : 15 h 47 min 15 s HNE, 15 h 54 HNE, 16 h 04 HNE et 16 h 13 HNE ; surveillance non déclarée vérifiée au-delà des passages lus          |

## Hors production tant que ceci reste vrai

- `runax.ca` répond encore 200 avec des en-têtes et un CDN Shopify (revérifié le 26 décembre 2026 à 15 h 59 HNE).
- Les huit moteurs ne sont pas terminés.
- Le checkout Shopify reste fermé.
- Aucune mise en production avec une anomalie bloquante ou un contrôle obligatoire en échec.
- 500 000 $ CA est une cible stratégique, pas une valeur acquise.
