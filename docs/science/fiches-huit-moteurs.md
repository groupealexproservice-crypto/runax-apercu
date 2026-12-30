# Fiches des huit moteurs

Ce document est tiré du contrat écrit dans le code (`lib/intelligence/contrat.ts`). Un test joue chaque moteur avec et sans chacune de ses entrées, et compare ces fiches au contrat (`tests/unit/sci04-contrat-moteurs.test.ts`). Pour les refaire : `npx vitest run sci04-contrat -u`.

**Aucun moteur n’est validé scientifiquement.** Ces essais prouvent que le code fait ce que la fiche dit, pas que la fiche est juste pour une personne. Règles et versions passées : [formules](formules-huit-moteurs.md).

Trois natures de valeur, dites aussi à l’écran :

- **observé** : noté au journal ou au profil, déclaré ou mesuré par un test, puis compté, additionné, résumé par une médiane ou comparé, sans modèle ;
- **estimé** : calculé par une formule ou un classement ;
- **recommandé** : proposé à la personne, jamais appliqué à sa place.

## 1. Intelligence, version 7

Réunit les sept autres lectures d’un même jour et y ajoute la charge et la distance des 7 derniers jours. Code : `lib/intelligence/moteur.ts`.

### Entrées

| Entrée                                    | Unité         | Vient de               | Sans elle                                                                    |
| ----------------------------------------- | ------------- | ---------------------- | ---------------------------------------------------------------------------- |
| Jour de la course                         | date ou jours | journal                | S’abstient : `journal-insuffisant`                                           |
| Distance courue                           | mètre         | journal                | S’abstient : `journal-insuffisant`                                           |
| Durée courue                              | seconde       | journal                | S’abstient : `charges-partielles`                                            |
| Effort ressenti, de 1 à 10                | note sur 10   | journal                | S’abstient : `charges-partielles`                                            |
| Accord « récupération »                   | oui ou non    | accords de la personne | Aucun bilan n’est lu : pas d’indice de récupération, pas de fatigue du jour. |
| Bilans de récupération                    | liste         | bilan déclaré          | Pas d’indice de récupération ni de fatigue du jour.                          |
| Distance de la course visée               | mètre         | course visée           | Pas d’estimation de course.                                                  |
| Terrain de la course visée                | mot           | course visée           | Le terrain n’est pas comparé, et rien ne le signale.                         |
| Tests validés par une personne            | liste         | test validé            | L’estimation part du journal.                                                |
| Séances prévues sans course, sur 14 jours | nombre        | séances prévues        | Pas de réponse d’Adaptive Training quand aucune règle précédente ne joue.    |
| Discipline du profil                      | mot           | profil de coureur      | Pas de discipline dans le portrait.                                          |
| Objectif du profil                        | mot           | profil de coureur      | Pas d’objectif dans le portrait.                                             |

Jamais lu : les sorties Strava, les doublons, les autres sports et les dates futures.

### Formules

- Publié (Foster, 2001) : Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.
- Publié (Gabbett, 2016) : Rapport des charges = charge de 7 jours ÷ (charge de 28 jours ÷ 4).

### Couverture minimale et abstention

Une course sur 7 jours avec sa durée et son effort ressenti. Chaque autre lecture garde sa propre couverture.

- `journal-insuffisant` : Moins de trois séances de course autorisées sur 28 jours. Le score reste vide.
- `charges-partielles` : Des charges de séance sont indisponibles. Les sommes connues ne servent pas aux comparaisons.

### Valeurs rendues

| Valeur                          | Unité                     | Nature  |
| ------------------------------- | ------------------------- | ------- |
| Distance sur 7 jours            | mètre                     | observé |
| Courses sur 7 jours             | nombre                    | observé |
| Jour de la dernière course      | date ou jours             | observé |
| Distance de la dernière course  | mètre                     | observé |
| Sorties Strava laissées de côté | nombre                    | observé |
| Courses de 7 jours avec charge  | nombre                    | observé |
| Courses de 7 jours sans charge  | nombre                    | observé |
| Courses saisies, 7 jours        | nombre                    | observé |
| Courses importées, 7 jours      | nombre                    | observé |
| Sorties Strava de 7 jours       | nombre                    | observé |
| Doublons de 7 jours             | nombre                    | observé |
| Charge des 7 derniers jours     | points (effort × minutes) | estimé  |
| Charge des 28 derniers jours    | points (effort × minutes) | estimé  |
| Rapport des charges             | rapport                   | estimé  |

### Limites

- N’ajoute aucune formule aux autres moteurs et n’applique rien : il réunit et il explique.
- « Hausse de charge » ne regarde pas la même période partout : deux quinzaines pour le score, deux semaines ailleurs. Un même journal peut être stable pour l’un et en hausse pour les autres.
- Une charge partielle s’affiche avec son état, mais n’entre dans aucune comparaison.

## 2. Performance Score, version 5

Un indice de 0 à 100 qui décrit surtout la régularité du journal de course sur 28 jours. Code : `lib/intelligence/performance-score.ts`.

### Entrées

| Entrée                     | Unité         | Vient de | Sans elle                               |
| -------------------------- | ------------- | -------- | --------------------------------------- |
| Jour de la course          | date ou jours | journal  | S’abstient : `journal-insuffisant`      |
| Distance courue            | mètre         | journal  | S’abstient : `journal-insuffisant`      |
| Durée courue               | seconde       | journal  | S’abstient : `donnees-score-partielles` |
| Effort ressenti, de 1 à 10 | note sur 10   | journal  | S’abstient : `donnees-score-partielles` |

Jamais lu : les sorties Strava, les doublons, les autres sports et les dates futures.

### Formules

- Publié (Foster, 2001) : Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.
- Choix du projet : Six composantes de 0 à 1 : régularité 25 % (courses sur 28 jours ÷ 12, au plus 1), progression 20 % (0,5 + écart de distance entre les deux quinzaines ÷ deux fois la première), performance 20 % (1 avec une course de 3 km, sinon 0,3), endurance 15 % (1 avec une course de 15 km, sinon 0,4), qualité 10 % (1 si chaque effort est noté), tolérance 10 % (0,3 si la charge monte de plus de 30 % d’une quinzaine à l’autre, sinon 1).

### Couverture minimale et abstention

Trois courses sur 28 jours, dont une avant et une pendant les 14 derniers jours, chacune avec sa durée et son effort ressenti. Confiance élevée à partir de huit courses.

- `journal-insuffisant` : Moins de trois séances de course autorisées sur 28 jours. Le score reste vide.
- `donnees-score-partielles` : Une composante du score manque (RPE, durée, volume d’avant ou charge d’avant). Le score reste vide.

### Valeurs rendues

| Valeur                    | Unité          | Nature  |
| ------------------------- | -------------- | ------- |
| Score                     | sur 100        | estimé  |
| Régularité                | part, de 0 à 1 | estimé  |
| Progression               | part, de 0 à 1 | estimé  |
| Performance               | part, de 0 à 1 | estimé  |
| Endurance                 | part, de 0 à 1 | estimé  |
| Qualité                   | part, de 0 à 1 | estimé  |
| Tolérance                 | part, de 0 à 1 | estimé  |
| Confiance                 | mot            | estimé  |
| Niveau de pratique        | mot            | estimé  |
| Courses lues sur 28 jours | nombre         | observé |

### Limites

- « Performance » ne mesure aucune vitesse : une course de 3 km suffit, quelle que soit son allure.
- Quand il s’affiche, le score va de 31 à 100, et « Qualité » y vaut toujours ses 10 points : elle ne distingue personne.
- Un volume qui double d’une quinzaine à l’autre fait monter le score de 3 points : 10 gagnés en progression, 7 perdus en tolérance.
- Sans course de 15 km, le score perd 9 points, même pour une personne qui prépare un 1 500 m.
- Il ne mesure ni la forme ni la santé, et ne lit ni la discipline ni les tests validés.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 3. Recovery Index, version 6

Un indice de récupération tiré du dernier bilan déclaré, comparé aux bilans précédents de la même personne. Code : `lib/intelligence/recovery-index.ts`.

### Entrées

| Entrée                                | Unité                     | Vient de                 | Sans elle                                                                                                |
| ------------------------------------- | ------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------- |
| Accord « récupération »               | oui ou non                | accords de la personne   | S’abstient : `accord-recuperation-absent`                                                                |
| Jour du bilan                         | date ou jours             | bilan déclaré            | S’abstient : `aucun-bilan`                                                                               |
| Fatigue déclarée, de 1 à 5            | note sur 5                | bilan déclaré            | S’abstient : `donnees-recuperation-partielles`                                                           |
| Durée de sommeil déclarée             | minute                    | bilan déclaré            | S’abstient : `donnees-recuperation-partielles`                                                           |
| Qualité de sommeil déclarée, de 1 à 5 | note sur 5                | bilan déclaré            | S’abstient : `donnees-recuperation-partielles`                                                           |
| Bilans des jours précédents           | liste                     | bilan déclaré            | Aucune référence personnelle : des repères communs à tous servent, et la confiance devient insuffisante. |
| Charge des 7 derniers jours           | points (effort × minutes) | calcul d’un autre moteur | Une hausse de charge ne se voit pas, et la confiance ne dépasse pas « moyenne ».                         |
| Charge des 7 jours d’avant            | points (effort × minutes) | calcul d’un autre moteur | Une hausse de charge ne se voit pas, et la confiance ne dépasse pas « moyenne ».                         |

Jamais lu : les bilans datés d’après le jour lu et les valeurs hors échelle. Aucun bilan n’est lu sans accord.

### Formules

- Publié (Foster, 2001) : Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.
- Choix du projet : Départ à 50. Fatigue : − 15 au-dessus de la moyenne personnelle de plus de 0,5, sinon − 12 à 4 ou 5, sinon + 8. Sommeil : − 12 sous la moyenne personnelle de plus de 30 minutes, sinon + 10 dès 7 heures. Qualité : − 8 à 1 ou 2, + 4 à 4 ou 5. Charge en hausse de plus de 30 % d’une semaine à l’autre : − 10.

### Couverture minimale et abstention

L’accord, et un bilan avec fatigue, durée et qualité du sommeil. Confiance moyenne à partir de deux bilans d’avant, élevée à partir de cinq si les deux charges sont connues.

- `accord-recuperation-absent` : Sans l’accord de récupération, aucun bilan de santé n’entre dans l’indice.
- `aucun-bilan` : Aucun bilan de récupération n’est disponible à cette date.
- `bilan-sans-mesure` : Le dernier bilan n’a ni fatigue, ni sommeil, ni qualité de sommeil. L’indice reste vide.
- `donnees-recuperation-partielles` : Le dernier bilan est incomplet. Les champs absents ne sont pas traités comme des zéros.

### Valeurs rendues

| Valeur           | Unité         | Nature  |
| ---------------- | ------------- | ------- |
| Indice           | sur 100       | estimé  |
| Confiance        | mot           | estimé  |
| Jour du bilan lu | date ou jours | observé |

### Limites

- L’indice va de 5 à 72, jamais jusqu’à 100.
- Il ne lit que des déclarations : ni fréquence cardiaque, ni variabilité, ni mesure physiologique.
- Dès le premier bilan, un nombre s’affiche sans référence personnelle ; la confiance est alors insuffisante.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 4. Adaptive Training, version 4

Propose de reprendre, de récupérer ou d’alléger, ou dit qu’aucune adaptation n’est proposée. Ne modifie rien. Code : `lib/intelligence/adaptatif.ts`.

### Entrées

| Entrée                                    | Unité                     | Vient de                 | Sans elle                                                                                   |
| ----------------------------------------- | ------------------------- | ------------------------ | ------------------------------------------------------------------------------------------- |
| Jours depuis la dernière course           | date ou jours             | journal                  | S’abstient : `derniere-course-inconnue`                                                     |
| Séances prévues sans course, sur 14 jours | nombre                    | séances prévues          | S’abstient : `seances-prevues-inconnues`                                                    |
| Charge des 7 derniers jours               | points (effort × minutes) | calcul d’un autre moteur | S’abstient : `charge-non-comparable`                                                        |
| Charge des 7 jours d’avant                | points (effort × minutes) | calcul d’un autre moteur | S’abstient : `charge-non-comparable`                                                        |
| Fatigue déclarée aujourd’hui, de 1 à 5    | note sur 5                | bilan déclaré            | La règle de la fatigue ne joue pas, et la réponse le dit.                                   |
| Niveau de pratique                        | mot                       | calcul d’un autre moteur | La phrase d’allègement ne s’adapte pas à un début de pratique ; la proposition est la même. |

Jamais lu : les sorties Strava, les doublons, les autres sports et les dates futures.

### Formules

- Publié (Foster, 2001) : Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.
- Choix du projet : La première règle vraie l’emporte : dix jours ou plus sans course ; fatigue de 4 ou 5 ; charge en hausse de plus de 30 % d’une semaine à l’autre ; deux séances prévues ou plus sans course en 14 jours.

### Couverture minimale et abstention

La date de la dernière course, le compte des séances prévues et les charges de deux semaines. Une règle déjà vraie n’attend pas les données des suivantes.

- `derniere-course-inconnue` : Aucune course autorisée dans le journal : le nombre de jours sans course n’est pas connu.
- `seances-prevues-inconnues` : Le nombre de séances prévues sans course n’est pas connu.
- `charge-non-comparable` : La charge d’une des deux semaines n’est pas connue : aucune course notée, ou un effort ressenti ou une durée manque.

### Valeurs rendues

| Valeur                          | Unité                     | Nature     |
| ------------------------------- | ------------------------- | ---------- |
| Proposition                     | mot                       | recommandé |
| Jours depuis la dernière course | date ou jours             | observé    |
| Séances prévues sans course     | nombre                    | observé    |
| Fatigue du jour                 | note sur 5                | observé    |
| Charge des 7 derniers jours     | points (effort × minutes) | estimé     |
| Charge des 7 jours d’avant      | points (effort × minutes) | estimé     |

### Limites

- Une séance prévue faite avec Strava seulement compte comme manquée : ces sorties ne sont pas lues.
- Ni le contenu ni l’intensité des séances prévues ne sont lus : seule leur date compte.
- Une reprise proposée n’est pas une promesse de retour à la charge d’avant, ni un avis médical.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 5. Digital Athlete, version 6

Un portrait statistique : distances, allure médiane, dernier test validé et niveau de pratique sur 28 jours. Code : `lib/intelligence/athlete-numerique.ts`.

### Entrées

| Entrée                         | Unité         | Vient de          | Sans elle                                                         |
| ------------------------------ | ------------- | ----------------- | ----------------------------------------------------------------- |
| Jour de la course              | date ou jours | journal           | S’abstient : `niveau-indetermine`                                 |
| Distance courue                | mètre         | journal           | S’abstient : `niveau-indetermine`                                 |
| Activité notée « course »      | mot           | journal           | S’abstient : `niveau-indetermine`                                 |
| Durée courue                   | seconde       | journal           | Pas d’allure médiane ; le niveau ne regarde plus que la distance. |
| Tests validés par une personne | liste         | test validé       | Pas de dernier test dans le portrait.                             |
| Discipline du profil           | mot           | profil de coureur | Pas de discipline dans le portrait.                               |
| Objectif du profil             | mot           | profil de coureur | Pas d’objectif dans le portrait.                                  |

Jamais lu : les sorties Strava, les doublons, les autres sports, les dates futures et une sortie sans activité notée.

### Formules

- Choix du projet : Sommes des distances sur 7 jours, 28 jours et tout le journal ; médiane des allures sur 28 jours.
- Choix du projet : Niveau sur 28 jours : indéterminé sous trois courses ; début de pratique sous 20 km ou au-delà de 6:30 par km ; pratique avancée dès 60 km à 4:30 par km ou plus vite ; pratique régulière sinon.

### Couverture minimale et abstention

Une course pour les sommes, une course avec sa durée pour l’allure, trois courses sur 28 jours pour le niveau.

- `niveau-indetermine` : Pas assez de séances pour décrire un niveau de pratique.
- `tests-contradictoires` : Les mesures des tests validés de même date et protocole se contredisent. Ces tests ne sont pas retenus.

### Valeurs rendues

| Valeur                          | Unité          | Nature  |
| ------------------------------- | -------------- | ------- |
| Courses du journal              | nombre         | observé |
| Distance de tout le journal     | mètre          | observé |
| Distance sur 7 jours            | mètre          | observé |
| Distance sur 28 jours           | mètre          | observé |
| Allure médiane sur 28 jours     | seconde par km | observé |
| Jour du dernier test validé     | date ou jours  | observé |
| Distance du test                | mètre          | observé |
| Durée du test                   | seconde        | observé |
| Discipline                      | mot            | observé |
| Objectif                        | mot            | observé |
| Sorties Strava laissées de côté | nombre         | observé |
| Niveau de pratique              | mot            | estimé  |

### Limites

- Le niveau ignore l’âge, le sexe, le terrain et le dénivelé : un coureur de sentier peut être mal classé.
- Du profil, seuls la discipline et l’objectif sont lus : ni le volume visé, ni les disponibilités, ni l’historique.
- Ce portrait n’est pas un double biologique : il décrit un journal, pas un corps.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 6. Race Predictor, version 6

Une estimation du temps sur la distance visée, avec une fourchette, à partir d’un seul effort déjà couru. Code : `lib/intelligence/prediction-course.ts`.

### Entrées

| Entrée                          | Unité         | Vient de               | Sans elle                                                                       |
| ------------------------------- | ------------- | ---------------------- | ------------------------------------------------------------------------------- |
| Distance de la course visée     | mètre         | course visée           | S’abstient : `cible-absente`                                                    |
| Distance courue                 | mètre         | journal ou test validé | S’abstient : `effort-absent`                                                    |
| Durée courue                    | seconde       | journal ou test validé | S’abstient : `effort-absent`                                                    |
| Jour de la course               | date ou jours | journal ou test validé | S’abstient : `effort-absent`                                                    |
| Tests validés par une personne  | liste         | test validé            | L’estimation part de la course du journal qui vaut le meilleur temps sur 10 km. |
| Dénivelé de cet effort          | mètre         | journal                | La confiance ne baisse pas : un dénivelé inconnu n’est pas signalé.             |
| Terrain de cet effort           | mot           | journal                | Le terrain n’est pas comparé, et rien ne le signale.                            |
| Terrain de la course visée      | mot           | course visée           | Le terrain n’est pas comparé, et rien ne le signale.                            |
| Jours depuis la dernière course | date ou jours | journal                | La confiance baisse, et la raison est écrite.                                   |

Jamais lu : les sorties Strava, les doublons, les autres sports, les dates futures, un effort de moins de 1 500 m ou hors de 2:30 à 12:00 par km, et le test de vitesse critique.

### Formules

- Publié (Riegel, 1981) : T2 = T1 × (D2 ÷ D1)^1,06. T1 et D1 : temps et distance de l’effort ; D2 : distance visée.
- Choix du projet : Fourchette : ± 3 % si la distance visée va de la moitié au double de celle de l’effort, ± 6 % sinon, ± 8 % si l’effort a plus de 90 jours.
- Choix du projet : Confiance élevée, sauf si une raison écrite la baisse à moyenne.

### Couverture minimale et abstention

Une distance visée, et un test validé ou une course d’au moins 1 500 m entre 2:30 et 12:00 par km.

- `cible-absente` : Aucune distance cible utilisable n’est enregistrée. L’estimation reste vide.
- `effort-absent` : Aucune course du journal ni aucun test validé ne convient au calcul. L’estimation reste vide.
- `effort-trop-court` : L’effort source est plus court que 1 500 m. L’estimation est refusée.
- `allure-invraisemblable` : L’allure de l’effort source sort de la plage retenue (2:30 à 12:00 par km).
- `strava-exclu` : Les sorties Strava sont exclues avant tout calcul.
- `doublon-ignore` : Les doublons du journal ne sont comptés qu’une fois.
- `tests-contradictoires` : Les mesures des tests validés de même date et protocole se contredisent. Ces tests ne sont pas retenus.

### Valeurs rendues

| Valeur                        | Unité          | Nature  |
| ----------------------------- | -------------- | ------- |
| Temps estimé                  | seconde        | estimé  |
| Bas de la fourchette          | seconde        | estimé  |
| Haut de la fourchette         | seconde        | estimé  |
| Demi-largeur de la fourchette | part, de 0 à 1 | estimé  |
| Confiance                     | mot            | estimé  |
| Distance visée                | mètre          | observé |
| Distance de l’effort          | mètre          | observé |
| Temps de l’effort             | seconde        | observé |
| Jour de l’effort              | date ou jours  | observé |
| Dénivelé de l’effort          | mètre          | observé |
| Terrain de l’effort           | mot            | observé |
| Terrain de la course visée    | mot            | observé |

### Limites

- La formule suppose la même forme et les mêmes conditions. Dénivelé, météo et terrain ne changent pas le temps calculé.
- Le dénivelé de la course visée n’est pas demandé, et un test validé n’a pas de terrain noté : une différence peut passer inaperçue.
- La fourchette est illustrative : ce n’est pas un intervalle statistique, et la confiance n’est pas une chance de réussir.
- Une sortie facile peut servir d’effort si le journal n’a rien de mieux : l’estimation est alors lente.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 7. Risk Monitor, version 3

Huit signaux indépendants sur la charge, l’effort, la fatigue et l’allure. Aucun total, aucune probabilité. Code : `lib/intelligence/risque.ts`.

### Entrées

| Entrée                                 | Unité         | Vient de      | Sans elle                               |
| -------------------------------------- | ------------- | ------------- | --------------------------------------- |
| Jour de la course                      | date ou jours | journal       | S’abstient : `derniere-course-inconnue` |
| Distance courue                        | mètre         | journal       | S’abstient : `derniere-course-inconnue` |
| Durée courue                           | seconde       | journal       | S’abstient : `charge-non-comparable`    |
| Effort ressenti, de 1 à 10             | note sur 10   | journal       | S’abstient : `charge-non-comparable`    |
| Fatigue déclarée aujourd’hui, de 1 à 5 | note sur 5    | bilan déclaré | S’abstient : `fatigue-non-declaree`     |

Jamais lu : les sorties Strava, les doublons, les autres sports et les dates futures.

### Formules

- Publié (Foster, 2001) : Charge d’une course = effort ressenti × minutes, arrondie. Charge d’une période = somme des charges, connue seulement si chaque course a son effort et sa durée.
- Publié (Gabbett, 2016) : Rapport des charges = charge de 7 jours ÷ (charge de 28 jours ÷ 4).
- Publié (Impellizzeri, 2020) : Ce rapport est contesté comme prédicteur de blessure : le signal le dit.
- Publié (Foster, 1998) : Monotonie = moyenne ÷ écart type des sept charges quotidiennes.
- Choix du projet : Seuils : charge en hausse de plus de 30 % ; deux courses à 8 ou plus d’effort ressenti ; fatigue de 4 ou 5 ; rapport au-dessus de 1,5 ; dix jours sans course ; monotonie de 2 ou plus ; allure médiane plus lente de plus de 8 % ; moins de 28 jours de journal.

### Couverture minimale et abstention

Chaque signal a la sienne : deux semaines de charges connues pour la hausse, une course notée chaque jour pour la monotonie (7 jours) et le rapport (28 jours), deux courses de chaque côté pour l’allure. Ce qui n’a pas pu être vérifié est nommé.

- `charge-non-comparable` : La charge d’une des deux semaines n’est pas connue : aucune course notée, ou un effort ressenti ou une durée manque.
- `efforts-non-notes` : Des courses des 7 derniers jours n’ont pas d’effort ressenti noté.
- `fatigue-non-declaree` : Aucune fatigue déclarée aujourd’hui, ou pas d’accord de récupération.
- `charge-quotidienne-incomplete` : Il faut une course avec effort ressenti et durée chaque jour de la période. Un jour sans course notée ne prouve pas un repos.
- `derniere-course-inconnue` : Aucune course autorisée dans le journal : le nombre de jours sans course n’est pas connu.
- `charges-identiques` : Les charges des 7 derniers jours sont toutes égales : leur écart type est nul, la monotonie ne se calcule pas.
- `allure-non-comparable` : Il faut au moins deux courses sur les 7 derniers jours et deux sur les 21 jours d’avant.

### Valeurs rendues

| Valeur                       | Unité      | Nature  |
| ---------------------------- | ---------- | ------- |
| Journal de moins de 28 jours | oui ou non | observé |
| Charge en hausse             | oui ou non | estimé  |
| Efforts élevés répétés       | oui ou non | observé |
| Fatigue forte déclarée       | oui ou non | observé |
| Rapport des charges élevé    | oui ou non | estimé  |
| Interruption                 | oui ou non | observé |
| Monotonie élevée             | oui ou non | estimé  |
| Allure ralentie              | oui ou non | observé |

### Limites

- L’absence de signal ne rassure sur rien, et aucun signal ne prédit une blessure.
- Sept charges quotidiennes égales n’ont pas de monotonie calculable, alors que c’est la semaine la plus monotone.
- Un seul jour sans course notée empêche la monotonie et le rapport des charges : la plupart des journaux n’en auront pas.
- Les antécédents de blessure ne sont pas lus : le produit ne les demande pas.
- Les seuils et les nombres sans source sont un choix du projet, à revoir par une personne qualifiée.

## 8. Data Hub, version 5

Ce que contient le journal : nombre de sorties, totaux, première et dernière dates, et d’où elles viennent. Code : `lib/intelligence/hub.ts`.

### Entrées

| Entrée                | Unité         | Vient de | Sans elle                            |
| --------------------- | ------------- | -------- | ------------------------------------ |
| Distance de la sortie | mètre         | journal  | S’abstient : `distance-inconnue`     |
| Durée de la sortie    | seconde       | journal  | S’abstient : `duree-inconnue`        |
| Jour de la sortie     | date ou jours | journal  | Pas de première ni de dernière date. |

Jamais lu : les sorties Strava et les dates futures. Les doublons sont comptés à part, hors des totaux. Toutes les activités comptent, pas seulement la course.

### Formules

- Choix du projet : Sommes des distances et des durées, comptes par origine. Deux sorties du même jour, à 50 m et 60 s près, comptent pour une.

### Couverture minimale et abstention

Une sortie. Un total n’existe que si toutes les sorties retenues ont cette mesure.

- `distance-inconnue` : Une sortie n’a pas de distance : le total des distances reste inconnu.
- `duree-inconnue` : Une sortie n’a pas de durée : le total des durées reste inconnu.

### Valeurs rendues

| Valeur                          | Unité         | Nature  |
| ------------------------------- | ------------- | ------- |
| Sorties lues                    | nombre        | observé |
| Sorties dans les totaux         | nombre        | observé |
| Doublons écartés                | nombre        | observé |
| Distance totale                 | mètre         | observé |
| Durée totale                    | seconde       | observé |
| Première sortie                 | date ou jours | observé |
| Dernière sortie                 | date ou jours | observé |
| Sorties saisies                 | nombre        | observé |
| Sorties venues d’un fichier     | nombre        | observé |
| Sorties d’une autre origine     | nombre        | observé |
| Sorties Strava laissées de côté | nombre        | observé |

### Limites

- Aucune montre n’est reliée directement.
- L’historique des corrections n’est pas gardé : le hub lit la dernière version de chaque sortie.
- Une distance de zéro est lue comme une distance manquante.

## Sources

- Riegel PS. Athletic records and human endurance. American Scientist, 1981.
- Foster C. Monitoring training in athletes with reference to overtraining syndrome. Med Sci Sports Exerc, 1998.
- Foster C et coll. A new approach to monitoring exercise training. J Strength Cond Res, 2001.
- Gabbett TJ. The training-injury prevention paradox. Br J Sports Med, 2016.
- Impellizzeri FM et coll. Acute:chronic workload ratio: conceptual issues and fundamental pitfalls. Int J Sports Physiol Perform, 2020.

Ces articles n’ont pas été relus pour écrire ces fiches.
