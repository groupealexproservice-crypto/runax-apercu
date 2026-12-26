# Carte des dépendances

Relevé : 26 décembre 2026, 15 h 42 HNE. Relecture Git : 15 h 44 HNE. Contrôle : 15 h 54 HNE. Relecture de cet agent : 15 h 56 HNE.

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

| Fait                                                                        | Preuve                                                                                                                                                      |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feature/grok-super-lab-a`                                                  | `ded0c00` à 15 h 44 HNE et au contrôle de 15 h 54 HNE ; relecture 15 h 56 HNE : `8dfd4228618b55f03e8f6a59e4a50d4bf1746c89`                                  |
| `feature/challenges-and-recap` = `e40afc761d842e08488c746cfd5a69bbeefda728` | fetch du 26 décembre 2026 ; message « Intelligence, second facteur chiffré et valorisation interne (#24) » ; date 15 h 39 HNE                               |
| `ded0c00` n’est pas ancêtre de `e40afc7`                                    | `git merge-base --is-ancestor`                                                                                                                              |
| `e40afc7` n’est pas ancêtre de `ded0c00`                                    | `git merge-base --is-ancestor`                                                                                                                              |
| Base commune                                                                | `d5ea6a093707781f6c8e656d857feb7519f32a85`                                                                                                                  |
| PR nº 22                                                                    | ouverte ; 15 h 44 HNE : `mergeable: false`, `dirty`, tête `ded0c00` ; 15 h 56 HNE : tête `8dfd4228`, `mergeable: true`, `unstable`                          |
| PR nº 24                                                                    | fusionnée, `merged_at` 2026-12-26T20:39:08Z, commit de fusion `e40afc7`                                                                                     |
| PR nº 23                                                                    | brouillon vers `main`, tête `3e142bcf61e50312287ab9bb116bb7ceecbcfdd4`, contrôles en échec                                                                  |
| PR nº 18 et nº 19                                                           | ouvertes, non fusionnées                                                                                                                                    |
| `docs/operations/`                                                          | absent sur `ded0c00`, `e40afc7`, `main`, `gh-pages`, `docs/asset-value-assurance`, `claude/benex-direction-technique`, `cursor/benex-ecosysteme-p0-p1-20f1` |
| Branches B, C, D                                                            | non poussées à 15 h 42 HNE, encore absentes à 15 h 44 HNE et au contrôle de 15 h 54 HNE                                                                     |
| PR nº 25                                                                    | ouverte, non fusionnée, tête `212404ea` vers `feature/grok-super-lab-a` ; 15 h 54 HNE : `mergeable: true`, `unstable`                                       |
| Règle d’intégration                                                         | `integration-rules.md` ; aucune intégration exécutée par le pôle E                                                                                          |

## Dépendances de production

```
A (moteurs incomplets)
  -> B (pages et espaces)
    -> D (tests et sécurité)
C (hébergement, paiement, DNS) -> D (préproduction)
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
