# Carte des dépendances

Relevé : 26 décembre 2026, 15 h 42 HNE. Actualisation vérifiée : 15 h 59 HNE. Contrôle : 17 h 17 HNE. Reprise : 31 décembre 2026, 10 h 07 HNE. Relecture : 10 h 33 HNE.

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

| Fait                                          | Preuve                                                                                                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature/grok-super-lab-a`                    | `7a82bd71ad427a9d49a6bf9d93bcb9bf63b85f74` à 10 h 41 HNE                                                                                                                          |
| Conflit A+B                                   | encore lu à 10 h 41 HNE sur `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts` ; B à `6b1808c9` ; examen par B non conclu                                |
| `docs/juridique/`                             | onze fichiers, mêmes blobs sur cette branche, A `10b9e85e`, B `d938f390`, C `4a223205` et `challenges-and-recap` ; brouillons, titulaire non établi                               |
| `docs/procedures/`                            | trois brouillons, mêmes blobs sur ces cinq têtes ; distincts de `docs/juridique/`                                                                                                 |
| `docs/conformite.md`                          | blob `96977bc5` identique sur ces cinq têtes ; suivi, pas un brouillon de `docs/juridique/`                                                                                       |
| `docs/a-confirmer.md`                         | blob `93c7c822` sur E, A et B ; blob `25fb8b9c` sur C et `challenges-and-recap` ; un fichier, deux versions                                                                       |
| Plan d’intégration                            | `plan-integration.md` relu à 10 h 33 HNE ; A+B encore en conflit sur deux fichiers ; proposition écrite, non appliquée ; aucune fusion                                            |
| `feature/challenges-and-recap`                | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` ; merge de la PR nº 22 lu le 26 décembre 2026 à 18 h 55 HNE ; le pôle E n’a pas fusionné                                               |
| Base commune de cette branche E et de A       | `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338` ; `10b9e85e` n’est pas ancêtre de `feature/benex-pole-e-operations`                                                                    |
| `ded0c00` n’est pas ancêtre de `e40afc7`      | `git merge-base --is-ancestor` ; lecture historique des deux têtes avant `16df2025`                                                                                               |
| `e40afc7` n’est pas ancêtre de `ded0c00`      | `git merge-base --is-ancestor` ; lecture historique des deux têtes avant `16df2025`                                                                                               |
| `ded0c00` et `e40afc7` ancêtres de `8dfd4228` | `git merge-base --is-ancestor` à 15 h 59 HNE                                                                                                                                      |
| Base commune de `ded0c00` et `e40afc7`        | `d5ea6a093707781f6c8e656d857feb7519f32a85`                                                                                                                                        |
| PR nº 22                                      | fusionnée, `merged_at` 2026-12-26T23:55:01Z, commit de fusion `e2ec3f66` ; `merged_by` `groupealexproservice-crypto` ; le pôle E n’a pas fusionné                                 |
| PR nº 24                                      | fusionnée, `merged_at` 2026-12-26T20:39:08Z, commit de fusion `e40afc7`                                                                                                           |
| PR nº 23                                      | brouillon vers `main`, tête `3e142bcf61e50312287ab9bb116bb7ceecbcfdd4`, contrôles en échec                                                                                        |
| PR nº 18 et nº 19                             | ouvertes, non fusionnées                                                                                                                                                          |
| PR nº 26                                      | ouverte, tête `cc5dd697`, base `feature/challenges-and-recap` ; `qualite` succès ; autres contrôles pas tous terminés                                                             |
| PR nº 27                                      | ouverte, tête `64e756e8`, base `feature/challenges-and-recap` ; contrôles pas terminés                                                                                            |
| PR nº 28                                      | ouverte, tête `6a2ae98f`, base `feature/challenges-and-recap` ; contrôles en file ou en cours                                                                                     |
| PR nº 29                                      | ouverte, tête `e9f66a0c` à 10 h 25 HNE ; `mergeable: true`, `unstable`                                                                                                            |
| PR nº 30                                      | ouverte, non fusionnée ; `feature/benex-revue-moteurs` à `9d4168668a72` à 17 h 17 HNE, base `cursor/pole-a-moteurs-science`                                                       |
| PR nº 34                                      | ouverte, tête `d938f390` à 10 h 25 HNE ; `mergeable: false`, `dirty` ; base API encore `150133d0` ; conflit lu sur deux fichiers                                                  |
| PR nº 37                                      | ouverte, tête `5d9c517f2df7`, `feature/benex-tests-integration` ; `mergeable: true`, `unstable` à 16 h 41 HNE                                                                     |
| PR nº 38                                      | fusionnée, `merged_at` 2026-12-26T23:53:24Z ; le pôle E n’a pas fusionné                                                                                                          |
| PR nº 27 et nº 40                             | fusionnées le 26 décembre 2026 vers 18 h 53 HNE vers `feature/challenges-and-recap` ; le pôle E n’a pas fusionné                                                                  |
| `docs/operations/`                            | présent sur `feature/benex-pole-e-operations` ; aussi présent sur `feature/challenges-and-recap` depuis `5ed165bc` ; l’inventaire des polices de cette reprise n’y est pas encore |
| Branches nommées B, C, D                      | `feature/benex-pole-b-produit`, `feature/benex-pole-c-infra` et `feature/benex-pole-d-qualite` encore absentes le 31 décembre 2026 à 10 h 05 HNE                                  |
| Pôle B à la reprise                           | `RUNNING` à 10 h 05 HNE, tête alors `89a3b9a1` ; relecture 10 h 10 HNE : tête `f27e7b6d`                                                                                          |
| Pôle C à la reprise                           | `RUNNING` à 10 h 05 HNE, tête alors `f32f00c8` ; relecture 10 h 08 HNE : `IDLE`, tête `812a1e94`                                                                                  |
| Branches Codex M1 à M4                        | M1 `f7bc620c` ; M2 `653e2378` ; M3 `9b26b75e` ; M4 `3bed0316` ; non fusionnées par le pôle E                                                                                      |
| Notices OFL                                   | absentes de cette branche ; présentes, même blob, sur `codex/ip-fonts-notices-2027` `95b049c9` et `feature/claude-runax-candidat-2027` `40e88079` ; non copiées ici               |
| PR nº 33                                      | brouillon, tête `653e2378` ; M2 a avancé après le contrôle de 17 h 17 HNE                                                                                                         |
| PR nº 25                                      | ouverte, non fusionnée, tête `99425099` ; `mergeable: true`, `unstable` ; base API encore `089605c0` ; ce lot ne met pas à jour la PR                                             |
| PR nº 39, 41, 42, 43                          | ouvertes, non fusionnées, vers `feature/challenges-and-recap` ; le pôle E ne les fusionne pas                                                                                     |
| PR nº 44, 45, 48 à 73                         | surtout des brouillons de diagnostic « NE PAS FUSIONNER » ; nº 46 et nº 47 ne sont pas des pull requests                                                                          |
| Règle d’intégration                           | `integration-rules.md` ; aucune intégration exécutée par le pôle E                                                                                                                |

## Dépendances de production

```
A (moteurs incomplets ; PR nº 22 lue fusionnée hors de ce lot ; PR nº 26 et 30 encore ouvertes)
  -> B (pages et espaces ; PR nº 34 encore ouverte)
    -> D (tests et sécurité ; PR nº 27 lue fusionnée hors de ce lot)
C (hébergement, paiement, DNS ; PR nº 28 et 29) -> D (préproduction)
Notices OFL déjà écrites sur d’autres branches -> intégration seulement par décision hors pôle E
D + décisions fondateur -> production runax.ca
E documente ; E ne déploie pas ; E ne met pas à jour les pull requests dans cette reprise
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
