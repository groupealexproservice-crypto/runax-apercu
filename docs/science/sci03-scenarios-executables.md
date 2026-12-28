# SCI-03 : les scénarios et les tests qui les jouent

Relevé du 28 décembre 2026. Contrat d'origine : `phase3-lab-contract.md` (`e8d66b3e`) et `phase3-validation-matrix.md`.

**Ce que ces tests prouvent** : le code calcule ce que la formule écrite annonce, sur les deux stockages, avec des
données fictives. **Ce qu'ils ne prouvent pas** : que la formule dit vrai d'un athlète. Aucun moteur n'a été validé par une
personne qualifiée en sciences du sport.

« Déjà » : le scénario avait un test avant ce relevé. « Ajouté » : le test a été écrit pour ce relevé.

## Charge : F01 à F12

| Scénario                                   | État | Test                                             |
| ------------------------------------------ | ---- | ------------------------------------------------ |
| F01 à F12, permutation, trois adaptateurs  | Déjà | `tests/unit/sci03-charge-references.test.ts`     |
| F01 à F12 lus par les services, JSON       | Déjà | même fichier                                     |
| F01 à F12 lus par les services, PostgreSQL | Déjà | `tests/postgres/sci03-charge-references.test.ts` |

## Recette du contrat

| Point                                                                | État                              | Test                                                                      |
| -------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| 1. Permutation de la charge                                          | Déjà                              | `sci03-charge-references`                                                 |
| 1. Permutation des huit moteurs, par le service                      | Ajouté                            | `sci03-moteurs` : « dans tout ordre de saisie »                           |
| 2. Parité des trois adaptateurs                                      | Déjà                              | `sci03-charge-references`, `science-core`, `convergence-intelligence-lab` |
| 3. Mêmes nombres et états en français et en anglais                  | Ajouté                            | `sci03-moteurs` : « recette 3 »                                           |
| 3. Aucun titre, note, ressenti, contexte ou courriel dans la lecture | Ajouté                            | `sci03-moteurs` : « recette 3 »                                           |
| 4. Retrait de l'accord avant restitution                             | Déjà en JSON, ajouté sur les deux | `intelligence-serveur`, `sci03-moteurs` : V03                             |
| 4. Changement de compte, compte supprimé, aucun cache                | Ajouté                            | `sci03-moteurs` : « recette 4 »                                           |
| 5. Résultats publiés dans `phase3-performance-fixtures.md`           | Ajouté                            | `tests/unit/sci03-performance-references.test.ts`                         |

`sci03-moteurs` désigne `tests/partages/sci03-moteurs.ts`, joué par `tests/unit/` (JSON) et `tests/postgres/`.

## Huit moteurs : critères SCI-V01 à SCI-V08

| Critère                                                           | État                   | Test                                                                                      |
| ----------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------- |
| V01 Mêmes données, mêmes mesures ; doublon sans effet             | Ajouté                 | `sci03-moteurs`                                                                           |
| V01 Une sortie Strava ne change rien                              | Déjà                   | `non-interference-strava-ia` (deux stockages)                                             |
| V02 Score borné, monotone composante par composante, absence dite | Ajouté                 | `tests/unit/sci03-invariants-moteurs.test.ts`                                             |
| V02 Score complet, valeur calculée à la main                      | Déjà (69), ajouté (92) | `huit-moteurs-serveur`, `sci03-moteurs`                                                   |
| V03 Retrait et accord périmé masquent les dérivés                 | Déjà et ajouté         | `versions-accord-recuperation`, `sci03-moteurs`                                           |
| V03 Mesure absente ≠ zéro                                         | Déjà                   | `intelligence-moteurs`                                                                    |
| V03 Changement de source signalé                                  | Sans objet             | Une seule source aujourd'hui : la déclaration de la personne. À reprendre avec une montre |
| V04 Ordre des règles contradictoires ; jamais appliquée           | Ajouté                 | `sci03-moteurs` : huit cas, plan relu avant et après                                      |
| V05 Relu à la même date, rien de plus récent n'y entre            | Ajouté                 | `sci03-moteurs` : V05                                                                     |
| V06 Identité, homogénéité, composition, monotonie                 | Déjà                   | `sci02-riegel-references`                                                                 |
| V06 Hors domaine : abstention                                     | Déjà et ajouté         | `perf01-selection-riegel`, `sci03-moteurs`                                                |
| V06 Trois distances et un test validé, valeurs à la main          | Ajouté                 | `sci03-moteurs` : V06                                                                     |
| V07 Signaux sans diagnostic ni probabilité ; abstention           | Ajouté                 | `sci03-moteurs` : V07                                                                     |
| V08 Réimport sans double compte ; jour civil                      | Déjà                   | `performance-lab-serveur` (deux stockages)                                                |
| V08 Unités, sources, doublon, isolation                           | Ajouté                 | `sci03-moteurs`                                                                           |
| V08 Fenêtre de sept jours aux changements d'heure                 | Ajouté                 | `sci03-invariants-moteurs`                                                                |

## Écarts trouvés, puis corrigés

| Écart                                                                               | Rouge constaté     | Correction                                |
| ----------------------------------------------------------------------------------- | ------------------ | ----------------------------------------- |
| Le hub comptait dès aujourd'hui une sortie datée de demain ; les autres moteurs non | JSON et PostgreSQL | Data Hub, version 4                       |
| Deux copies Strava faisaient dire « doublon ignoré » à l'athlète numérique          | JSON et PostgreSQL | Digital Athlete, version 4                |
| Sans course de 3 km, le score perdait 14 points sans le dire                        | fonction pure      | Performance Score, version 5, même calcul |
| Une sortie Strava datée de demain comptait déjà parmi les sorties non lues          | trouvé par Dot     | Intelligence 6, Digital Athlete 5         |
| Des bilans sans mesure valide rendaient la récupération plus sûre d'elle            | trouvé par Dot     | Recovery Index, version 6, mêmes points   |
| Le texte disait « plus de dix jours », la règle joue à dix                          | fonction pure      | Texte seul                                |
| Le texte disait « au moins 30 minutes » et « au moins 8 % », la règle demande plus  | fonction pure      | Texte seul                                |

## Calcul des valeurs attendues

Journal fictif, jours comptés avant le 26 décembre 2026. Charge : effort × minutes.

| Jour | Distance | Durée  | Effort | Charge |     | Jour | Distance | Durée  | Effort | Charge |
| ---- | -------- | ------ | ------ | ------ | --- | ---- | -------- | ------ | ------ | ------ |
| −1   | 8 km     | 44 min | 5      | 220    |     | −15  | 8 km     | 42 min | 5      | 210    |
| −3   | 5 km     | 25 min | 6      | 150    |     | −17  | 5 km     | 24 min | 7      | 168    |
| −6   | 16 km    | 96 min | 4      | 384    |     | −20  | 12 km    | 72 min | 4      | 288    |
| −8   | 8 km     | 40 min | 5      | 200    |     | −22  | 8 km     | 44 min | 5      | 220    |
| −10  | 6 km     | 36 min | 3      | 108    |     | −24  | 5 km     | 30 min | 2      | 60     |
| −13  | 15 km    | 90 min | 4      | 360    |     | −27  | 12 km    | 68 min | 4      | 272    |

- **Charge** : 754 sur 7 jours, 668 les 7 jours d'avant (rapport 1,13, sous 1,3) ; 1 422 et 1 218 par quinzaine.
- **Score** : régularité 12/12 = 1 ; progression 0,5 + (58 − 50) / 100 = 0,58 ; performance 1 ; endurance 1 ; qualité 1 ;
  tolérance 1. Soit 25 + 11,6 + 20 + 15 + 10 + 10 = 91,6, arrondi à **92**.
- **Allure médiane** : douze allures triées, la sixième vaut 330 s/km et la septième 340 : **335 s/km**.
- **Prédiction** : meilleur équivalent 10 km, les 5 km en 1 440 s (3 002 s). Pour 21 097 m : 1 440 × 4,2194^1,06 =
  **6 624 s**, ± 6 % car la cible fait plus du double. Test validé de 10 km en 2 760 s : 2 760 × 2,1097^1,06 = **6 090 s**.
- **Récupération** : fatigue 3 contre 2,4 en moyenne, −15 ; sommeil 421 minutes contre 450, à 29 minutes, donc pas
  « sous la moyenne », et plus de 7 heures, +10 ; qualité 2, −8. Soit 50 − 15 + 10 − 8 = **37**.
- **Rapport des charges** (autre journal, 28 jours de suite) : 1 060 / (2 320 / 4) = **1,83** ; monotonie 151,43 / 21,00 =
  **7,2**.
- **Jeux de performance** : comptages, sommes et estimations recalculés par un script Python séparé ; mêmes résultats que le
  document publié.

## Rejouer

```bash
npx vitest run tests/unit/sci03                       # JSON et fonctions pures
npx vitest run --config vitest.postgres.config.ts sci03   # PostgreSQL, avec une base de test
```
