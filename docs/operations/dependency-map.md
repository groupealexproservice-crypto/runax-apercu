# Carte des dépendances

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 17 HNE. Réconciliation v2 : 18 h 15 HNE. L’ordre d’intégration à jour est dans `tableau-pilotage.md`.

## Dépendances entre pôles

| Pôle | Peut commencer sans attendre                                        | Doit attendre                                                                                             | Livre à                                                                     |
| ---- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A    | architecture, moteurs, science, sur `feature/grok-super-lab-a`      | rien pour continuer le travail déjà en cours                                                              | B pour les lectures d’interface ; D pour les preuves ; E pour le patrimoine |
| B    | lecture de `ded0c00` et création de `feature/benex-pole-b-produit`  | contrats stables de A pour brancher les moteurs aux pages ; ne pas inventer d’écrans déjà livrés ailleurs | D pour les parcours ; C pour la préproduction                               |
| C    | inventaire d’hébergement, lecture seule de Shopify et de `runax.ca` | décision du fondateur pour DNS, dépense, paiement, déploiement                                            | D pour la préproduction testée ; fondateur pour la production               |
| D    | lecture des branches existantes et de la CI                         | livraisons A/B/C à tester ; ne pas corriger sur la branche d’un autre pôle                                | E pour `quality-register.md`                                                |
| E    | création de `docs/operations/` depuis `ded0c00`                     | passations des autres pôles pour mettre à jour les registres                                              | tous les agents                                                             |

Les pôles B, C, D et E peuvent avancer en parallèle sur des fichiers distincts. La mise en production attend C, D, et les décisions du fondateur.

## Dépendances Git vérifiées

| Fait                                                                        | Preuve                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature/grok-super-lab-a`                                                  | `089605c035ff9f93e9d51b60e389bdd87fbe52f1` à 17 h 17 HNE ; relecture 17 h 18 HNE : `4b50826aa6c4`, « Laisser indisponibles la progression sans base et l’allure non comparable »                                                  |
| `feature/challenges-and-recap` = `e40afc761d842e08488c746cfd5a69bbeefda728` | fetch du 26 décembre 2026 ; message « Intelligence, second facteur chiffré et valorisation interne (#24) » ; date 15 h 39 HNE                                                                                                     |
| `ded0c00` n’est pas ancêtre de `e40afc7`                                    | `git merge-base --is-ancestor` ; lecture historique des deux têtes avant `16df2025`                                                                                                                                               |
| `e40afc7` n’est pas ancêtre de `ded0c00`                                    | `git merge-base --is-ancestor` ; lecture historique des deux têtes avant `16df2025`                                                                                                                                               |
| `ded0c00` et `e40afc7` ancêtres de `8dfd4228`                               | `git merge-base --is-ancestor` à 15 h 59 HNE                                                                                                                                                                                      |
| Base commune de `ded0c00` et `e40afc7`                                      | `d5ea6a093707781f6c8e656d857feb7519f32a85`                                                                                                                                                                                        |
| PR nº 22                                                                    | ouverte, non fusionnée, tête `089605c0` à 17 h 17 HNE ; relecture 17 h 18 HNE : tête `4b50826a`, `mergeable: true`, `unstable` ; CI non terminée                                                                                  |
| PR nº 24                                                                    | fusionnée, `merged_at` 2026-12-26T20:39:08Z, commit de fusion `e40afc7`                                                                                                                                                           |
| PR nº 23                                                                    | brouillon vers `main`, tête `3e142bcf61e50312287ab9bb116bb7ceecbcfdd4`, contrôles en échec                                                                                                                                        |
| PR nº 18 et nº 19                                                           | ouvertes, non fusionnées                                                                                                                                                                                                          |
| PR nº 26                                                                    | ouverte, tête `cc5dd697`, base `feature/challenges-and-recap` ; `qualite` succès ; autres contrôles pas tous terminés                                                                                                             |
| PR nº 27                                                                    | ouverte, tête `64e756e8`, base `feature/challenges-and-recap` ; contrôles pas terminés                                                                                                                                            |
| PR nº 28                                                                    | ouverte, tête `6a2ae98f`, base `feature/challenges-and-recap` ; contrôles en file ou en cours                                                                                                                                     |
| PR nº 29                                                                    | ouverte, tête `f32f00c8`, `mergeable: true`, `unstable` à 17 h 17 HNE                                                                                                                                                             |
| PR nº 30                                                                    | ouverte, non fusionnée ; `feature/benex-revue-moteurs` à `9d4168668a72` à 17 h 17 HNE, base `cursor/pole-a-moteurs-science`                                                                                                       |
| PR nº 34                                                                    | ouverte, non fusionnée, tête `89a3b9a1` ; relecture 17 h 17 HNE : `mergeable: true`, `unstable` ; base API encore `150133d0`                                                                                                      |
| PR nº 37                                                                    | ouverte, tête `5d9c517f2df7`, `feature/benex-tests-integration` ; `mergeable: true`, `unstable` à 16 h 41 HNE                                                                                                                     |
| PR nº 38                                                                    | ouverte, tête `6190cc40` à 17 h 17 HNE ; `mergeable: true`, `unstable` à 17 h 18 HNE ; `367c269f` intégré par merge dans cette branche seulement                                                                                  |
| `docs/operations/`                                                          | présent sur `feature/benex-pole-e-operations` ; absent des autres têtes lues à l’ouverture de ce dossier                                                                                                                          |
| Branches nommées B, C, D                                                    | `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` encore absentes à 17 h 17 HNE                                                                                                      |
| Pôle B à 17 h 17 HNE                                                        | session lue sur `cursor/benex-pole-b-produit-c4ab` à `89a3b9a1`                                                                                                                                                                   |
| Pôle C à 17 h 17 HNE                                                        | `cursor/benex-pole-c-infra-ce58` à `f32f00c8`, pas sur `feature/benex-pole-c-infra`                                                                                                                                               |
| Branches Codex à 17 h 17 HNE                                                | `codex/benex-coaching-35` `9b26b75e` ; `codex/benex-donnees-absentes` `f7bc620c` ; `codex/benex-parcours-espaces` `18c3a3b7` ; `codex/benex-specifications-scientifiques` `3bed0316` ; non fusionnées ; réconciliation non lancée |
| M4 et `bdbe6ea`                                                             | `bdbe6ea` n’est pas ancêtre de `3bed0316` ; base commune lue `3c615cda`                                                                                                                                                           |
| PR nº 25                                                                    | ouverte, non fusionnée, tête `391a44bc` vers `feature/grok-super-lab-a` ; relecture 17 h 18 HNE : fusionnabilité `unknown` ; CI non terminée                                                                                      |
| Règle d’intégration                                                         | `integration-rules.md` ; aucune intégration exécutée par le pôle E                                                                                                                                                                |

## Dépendances de production

```
A (moteurs incomplets ; PR nº 22, 26 et 30)
  -> B (pages et espaces)
    -> D (tests et sécurité ; PR nº 27)
C (hébergement, paiement, DNS ; PR nº 28 et 29) -> D (préproduction)
PR nº 29 : fusionnabilité relue à 16 h 05 HNE ; CI encore à conclure avant toute intégration
D + décisions fondateur -> production runax.ca
E documente ; E ne déploie pas
```

## Valorisation

La synchronisation documentaire lit les trois sources. Elle ne fusionne pas les montants.

| Source    | Fichier                              | Montant    | Nature                                     |
| --------- | ------------------------------------ | ---------- | ------------------------------------------ |
| `ded0c00` | `docs/valuation/replacement-cost.md` | 125 000 $  | estimation interne, méthode départementale |
| `e40afc7` | `docs/valuation/replacement-cost.md` | 213 750 $  | estimation interne, 1 710 h × 125 $        |
| les deux  | cible stratégique                    | 500 000 $  | objectif, pas une valeur acquise           |
| `3e142bc` | PR nº 23, `replacement-cost.md`      | Non estimé | brouillon, aucun test de ce cycle          |

La comparaison actif par actif est dans `docs/valuation/consolidation-sources.md`. Les montants ne sont pas additionnés.

## Contrôle toutes les cinq minutes

Dépendance externe au dépôt. Le briefing du 26 décembre 2026 vers 15 h 41 HNE indique que le contrôle était programmé et qu’aucun passage n’avait encore eu lieu. Ce lot n’a pas relu l’automatisation elle-même : l’identifiant n’était pas dans la mission, et aucune session `automations` n’était visible. Voir `incident-register.md`.
