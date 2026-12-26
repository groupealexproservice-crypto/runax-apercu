# Huit moteurs nommés — état réel

Date : 26 décembre 2026. Code : `lib/intelligence/`. Tests : `tests/unit/intelligence-moteurs.test.ts`.

Aucun de ces moteurs n’est terminé (`termine: false`). Une lecture partielle n’est pas une intégration. Les pages n’appellent pas encore `assemblerIntelligence()` : l’équipe d’interface n’a pas livré sa branche, et ce lot ne modifie pas `app/**`.

| Id                  | État          | Ce qui est réel                                                                | Ce qui manque                                                         |
| ------------------- | ------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `intelligence`      | incomplet     | Agrège doublons, confiance de prédiction et nombre de signaux                  | Aucune recommandation, aucune règle de décision                       |
| `performance-score` | non construit | Le refus est explicite : `score` et `ponderation` restent nuls                 | Pondération documentée, tests de l’indice                             |
| `recovery-index`    | incomplet     | Indice 0–100 à partir des bilans de fatigue déclarés, référence personnelle    | Fréquence cardiaque au repos, variabilité, sommeil objectif           |
| `adaptive-training` | non construit | Le plan existant reste un exemple                                              | Modifier une séance, replanifier une semaine, justifier un changement |
| `digital-athlete`   | incomplet     | Représentation statistique : discipline, objectif, séances dédoublonnées, test | Habitudes, contraintes, préférences, réponse observée                 |
| `race-predictor`    | incomplet     | Riegel, fourchette, confiance, passages à allure constante                     | Conditions, dénivelé, physiologie                                     |
| `risk-monitor`      | incomplet     | Signaux prudents, `diagnostic: false`                                          | Douleurs déclarées comme journal dédié, dégradation de performance    |
| `data-hub`          | incomplet     | Mètres, secondes, America/Montreal, sources, doublons                          | Synchronisation montre, permissions fournisseur                       |

Le journal reste la seule source des séances. Aucun connecteur n’est présenté comme branché.
