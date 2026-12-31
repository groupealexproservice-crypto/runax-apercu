# Backlog maître

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 17 HNE. Reprise : 31 décembre 2026, 10 h 07 HNE. Relecture : 10 h 33 HNE. Les estimations de valorisation restent dans `docs/valuation/`. Elles ne sont pas des tâches terminées. 125 000 $ et 213 750 $ restent distincts. 500 000 $ reste une cible.

Légende : `P0` bloque la coordination ou la mise en ligne. `ouvert` n’est pas commencé dans ce registre. `en_cours` a une session observée. `fait` a une preuve dans ce lot. `bloque` attend une décision, un accès ou une autre branche.

## P0 — Coordination

| Id        | Tâche                                                                                                           | Pôle      | État   | Preuve ou dépendance                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------- | --------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| E-P0-01   | Créer `docs/operations/` et les dix registres                                                                   | E         | fait   | ce dossier, branche `feature/benex-pole-e-operations`                                                                                               |
| E-P0-02   | Nommer les cinq pôles, missions, branches et dépendances                                                        | E         | fait   | `agent-registry.md`, `task-ownership.md`, `dependency-map.md`                                                                                       |
| E-P0-03   | Consigner PR nº 24 et les pull requests encore ouvertes, sans fusion                                            | E         | fait   | `handover-log.md`, `dependency-map.md`                                                                                                              |
| E-P0-04   | Garder 125 000 $ et 213 750 $ comme deux estimations internes distinctes                                        | E         | fait   | `architecture-decisions.md`                                                                                                                         |
| E-P0-05   | Ouvrir une pull request de `feature/benex-pole-e-operations` vers `feature/grok-super-lab-a`, sans la fusionner | E         | fait   | PR nº 25 ouverte, non fusionnée                                                                                                                     |
| ALL-P0-01 | Lire `docs/operations/` avant d’écrire, puis déposer une passation                                              | A B C D E | ouvert | `handover-log.md`                                                                                                                                   |
| E-P0-06   | Relire la CI de la PR nº 25 ; corriger seulement en cas d’échec                                                 | E         | fait   | tête `1040ddee` relue le 31 décembre 2026 : `qualite`, `postgres` et `parcours` succès ; Cursor Approval et Cursor Security succès ; aucun échec lu |
| E-P0-08   | Consolider les trois sources de valorisation sans additionner les estimations                                   | E         | fait   | `docs/valuation/consolidation-sources.md`                                                                                                           |
| E-P0-07   | Écrire la règle d’intégration sans intégrer                                                                     | E         | fait   | `integration-rules.md`                                                                                                                              |

## Pôles — missions encore ouvertes

| Id   | Tâche                                                                                                         | Pôle | État     | Dépendance                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------- | ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Poursuivre l’architecture et les huit moteurs, sans les déclarer terminés                                     | A    | en_cours | aucun moteur déclaré terminé ; PR nº 26 ouverte ; tête `10b9e85e` à 10 h 32 HNE                                                             |
| A-02 | Réconcilier `feature/grok-super-lab-a` et `feature/challenges-and-recap` sans écraser l’un par l’autre        | A, E | en_cours | PR nº 22 lue fusionnée, commit `e2ec3f66` ; cette branche E n’a pas `abcdc01f` comme ancêtre ; le pôle E n’a pas fusionné                   |
| A-03 | Traiter le 404 blanc signalé pour un membre ordinaire sur `/administration` et `/administration/valorisation` | A, D | en_cours | Playwright lu sur `3fe8e66` : 4 réussis, bureau et mobile ; pôle E n’a pas rejoué le parcours                                               |
| A-04 | Revue des moteurs : données manquantes, bilan futur, totaux du hub                                            | A    | en_cours | PR nº 30 ouverte, non fusionnée ; `feature/benex-revue-moteurs` à `9d4168668a72` ; revue scientifique terminée à 16 h 41 HNE                |
| B-01 | Créer `feature/benex-pole-b-produit` et livrer le produit web, l’expérience et les espaces professionnels     | B    | en_cours | `cursor/benex-pole-b-produit-c4ab` à `d938f390` à 10 h 32 HNE ; conflit A+B encore lu sur deux fichiers ; proposition écrite, non appliquée |
| B-02 | Applications mobiles natives                                                                                  | B    | bloque   | aucun projet iOS ou Android dans ce dépôt ; comptes de publication non ouverts ici                                                          |
| C-01 | Documenter hébergement, intégrations, préproduction                                                           | C    | en_cours | `cursor/benex-pole-c-infra-ce58` à `4a223205` à 10 h 32 HNE ; PR nº 29 ouverte ; `merge-tree` A+C sans conflit                              |
| C-02 | Mise en production sur `runax.ca`                                                                             | C    | bloque   | 31 décembre 2026 : accueil 200 Railway, titre RUNAX ; `/legal/licences` 401 ; `www` encore Shopify ; DNS et déploiement interdits ici       |
| C-03 | Abonnements et paiements réels                                                                                | C    | bloque   | checkout fermé ; décision du fondateur requise                                                                                              |
| D-01 | Tests, sécurité, performances, anomalies                                                                      | D    | en_cours | aucune branche lue le 31 décembre 2026 ; session D `RUNNING` à la reprise ; PR nº 27 lue fusionnée hors de ce lot                           |
| D-02 | Rejouer les contrôles obligatoires avant toute mise en ligne                                                  | D    | ouvert   | CI de la PR nº 23 en échec au dernier relevé ; CI de `1040ddee` lue en succès ; cela ne suffit pas à une mise en ligne                      |
| E-01 | Tenir le patrimoine : propriété intellectuelle, documentation, valorisation sans fusionner les estimations    | E    | en_cours | inventaire du 31 décembre 2026 : procédures, conformité et onze brouillons juridiques comptés à part ; titulaire toujours non établi        |
| E-02 | Vérifier le contrôle programmé toutes les cinq minutes, avec preuves de passage, de reprise et d’anti-doublon | E    | en_cours | passages consignés jusqu’à 17 h 17 HNE ; arrêt vers 17 h 19 HNE ; reprise le 31 décembre 2026 ; surveillance non déclarée vérifiée au-delà  |

## Hors production tant que ceci reste vrai

- `runax.ca` n’est pas déclaré en production autorisée. Le 31 décembre 2026, l’accueil répond 200 via Railway ; `/legal/licences` répond 401 ; `www.runax.ca` redirige encore avec des en-têtes Shopify.
- Les huit moteurs ne sont pas terminés.
- Le checkout Shopify reste fermé.
- Aucune mise en production avec une anomalie bloquante ou un contrôle obligatoire en échec.
- 500 000 $ CA est une cible stratégique, pas une valeur acquise.
