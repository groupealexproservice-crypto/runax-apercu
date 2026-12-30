# Dossier de validation externe des huit moteurs

Écrit le 30 décembre 2026, pour une personne qualifiée en sciences du sport qui ne connaît ni RUNAX ni son code. Rien ici
ne demande de lire du code.

**Aucun moteur n'est validé, et personne n'a encore répondu à ce dossier.** Des essais automatiques montrent que le code
fait ce qui est écrit ici. Ils ne montrent pas que c'est juste pour une personne qui court.

## Ce qu'on vous demande

1. Lire la fiche d'un moteur et refaire son exemple à la main.
2. Dire si la règle est défendable, et répondre aux questions numérotées.
3. Fixer les seuils d'acceptation avant de voir des résultats. Ce dossier n'en propose aucun.
4. Remplir le [tableau de décision](#décision) : accepté, accepté avec changements, ou refusé.

Les mots sont les mêmes qu'à l'écran :

- **observé** : noté par la personne, ou mesuré par un test ;
- **estimé** : calculé par une formule ou un classement ;
- **recommandé** : proposé, jamais appliqué à la place de la personne.

« Publié » : la formule vient d'un article cité. « Choix du projet » : le nombre a été fixé pendant le développement, sans
étude à l'appui. Ce sont les premiers à revoir.

## Données et accord, pour tous les moteurs

Aucune étude n'est ouverte et aucune donnée réelle n'a servi : tous les exemples sont fictifs. Une étude demanderait :

- des personnes volontaires, et un accord écrit pour cette étude, distinct de celui du produit, que chacune peut retirer ;
- pour la fatigue, le sommeil, une douleur ou une blessure, un accord qui les nomme : ce sont des données de santé ;
- des fichiers sans nom, sans courriel et sans lieu ;
- aucune donnée venue de Strava : le produit n'en donne à aucun moteur ([règle](strava-exclusion.md)).

Le texte de l'accord, l'âge minimal, la durée de conservation et l'avis d'un comité d'éthique sont à fixer avec des
personnes qualifiées. Ce dossier ne les règle pas. La personne qui valide indique aussi ses liens avec RUNAX, s'il y en a.

## Exemple commun

Une seule personne, fictive, sert aux huit fiches. Les jours se comptent à rebours : 0 est le jour de la lecture, 1 la
veille. L'effort ressenti va de 1 à 10. Charge = effort × minutes.

### Courses du journal

| Jours avant | Distance | Durée  | Effort | Charge | Allure par km |
| ----------- | -------- | ------ | ------ | ------ | ------------- |
| 1           | 8 km     | 44 min | 5      | 220    | 5:30          |
| 3           | 5 km     | 25 min | 6      | 150    | 5:00          |
| 6           | 16 km    | 96 min | 4      | 384    | 6:00          |
| 8           | 8 km     | 40 min | 5      | 200    | 5:00          |
| 10          | 6 km     | 36 min | 3      | 108    | 6:00          |
| 13          | 15 km    | 90 min | 4      | 360    | 6:00          |
| 15          | 8 km     | 42 min | 5      | 210    | 5:15          |
| 17          | 5 km     | 24 min | 7      | 168    | 4:48          |
| 20          | 12 km    | 72 min | 4      | 288    | 6:00          |
| 22          | 8 km     | 44 min | 5      | 220    | 5:30          |
| 24          | 5 km     | 30 min | 2      | 60     | 6:00          |
| 27          | 12 km    | 68 min | 4      | 272    | 5:40          |

Par semaine, de la plus récente à la plus ancienne : 29 km et 754 points ; 29 km et 668 points ; 25 km et 666 points ;
25 km et 552 points.

### Autres sorties

Seul Data Hub les regarde.

| Jours avant | Distance | Durée       | Effort | Ce que c'est                                        |
| ----------- | -------- | ----------- | ------ | --------------------------------------------------- |
| 1           | 8,03 km  | 44 min 15 s | 5      | La course de la veille, importée aussi d'un fichier |
| 2           | 10 km    | 50 min      | 6      | Une sortie venue de Strava                          |
| 5           | 4 km     | 50 min      | 2      | Une marche                                          |

### Bilans déclarés

Fatigue et qualité du sommeil vont de 1 à 5.

| Jours avant | Fatigue | Sommeil | Qualité du sommeil |
| ----------- | ------- | ------- | ------------------ |
| 0           | 3       | 421 min | 2                  |
| 1           | 2       | 450 min | 4                  |
| 2           | 3       | 440 min | 3                  |
| 3           | 2       | 460 min | 4                  |
| 4           | 3       | 445 min | 3                  |
| 5           | 2       | 455 min | 4                  |

### Reste de l'exemple

- Course visée : 10 km, sur sentier. Toutes les courses du journal sont sur route.
- Deux séances prévues n'ont pas de course le même jour, sur les 14 derniers jours.
- Aucun test validé.

## 1. Intelligence, version 7

### Ce qu'il affirme

« Voici ce que disent vos données aujourd'hui. » Il réunit les sept autres moteurs, et ajoute la distance et la charge des
7 derniers jours. Il n'applique rien.

### Formule et source

- Charge d'une course = effort ressenti × minutes. Publié : Foster, 2001.
- Charge d'une période = somme des charges. S'il manque un effort ou une durée, elle est dite partielle et ne sert à
  aucune comparaison. Choix du projet.
- Rapport des charges = charge de 7 jours ÷ (charge de 28 jours ÷ 4). Publié : Gabbett, 2016.

### Exemple refait à la main

- Charge de 7 jours : `5 × 44 + 6 × 25 + 4 × 96 = 754` points.
- Charge de 28 jours : `754 + 668 + 666 + 552 = 2 640` points.
- Rapport des charges : `754 ÷ (2 640 ÷ 4) = 1,14`. **Il n'est pas affiché** : 16 des 28 jours n'ont pas de course notée,
  et le produit ne sait pas si c'était un repos ou un oubli.

### Données et accord nécessaires

Des journaux tenus avec l'effort ressenti, et une autre mesure de la charge prise pendant les mêmes séances, choisie par la
personne qui valide. À regarder : si les deux montent et descendent ensemble, personne par personne.

### Questions

- IN-1. Une sortie peut être notée plusieurs jours après. À partir de quel délai l'effort ressenti n'est-il plus fiable ?
- IN-2. L'écran demande « Effort ressenti, de 1 à 10 ». Faut-il dire qu'il porte sur toute la séance, et décrire les
  degrés ?
- IN-3. Faut-il proposer de noter un jour de repos ? Sans cela, un jour vide reste inconnu.

### Ce qui ferait refuser

- La charge calculée ne suit pas l'autre mesure. Seuil : à fixer par la personne qui valide.
- Deux moteurs se contredisent le même jour, et l'écran ne l'explique pas.

## 2. Performance Score, version 5

### Ce qu'il affirme

Un nombre sur 100 qui décrit surtout la régularité du journal sur 28 jours. Malgré son nom, il ne mesure ni la vitesse, ni
la forme, ni la santé.

### Formule et source

La somme de six parts. Poids et seuils : choix du projet. La tolérance lit la charge publiée par Foster, 2001.

| Part        | Points | Règle                                                                                                      |
| ----------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| Régularité  | 25     | Nombre de courses sur 28 jours ÷ 12, au plus 1                                                             |
| Progression | 20     | 0,5 + (distance des 14 derniers jours − distance des 14 d'avant) ÷ (2 × distance des 14 d'avant), de 0 à 1 |
| Performance | 20     | Tout si une course fait 3 km ou plus, 0,3 sinon                                                            |
| Endurance   | 15     | Tout si une course fait 15 km ou plus, 0,4 sinon                                                           |
| Qualité     | 10     | Tout si chaque effort est noté ; sinon, pas de score                                                       |
| Tolérance   | 10     | 0,3 si la charge monte de plus de 30 % d'une quinzaine à l'autre, tout sinon                               |

Il faut trois courses, dont une dans chaque quinzaine. La confiance est élevée à partir de huit.

### Exemple refait à la main

- Régularité : `25 × 12 ÷ 12 = 25`.
- Progression, 58 km contre 50 km : `20 × (0,5 + (58 − 50) ÷ (2 × 50)) = 11,6`.
- Performance : 20. Endurance, avec 16 km et 15 km : 15. Qualité : 10.
- Tolérance : `1 422 ÷ 1 218 = 1,17`, sous 1,3, donc 10.
- Total : `25 + 11,6 + 20 + 15 + 10 + 10 = 91,6`, affiché **92 sur 100**, confiance élevée.

À connaître :

- Quatre courses en 28 jours, à volume égal et sans 15 km, donnent déjà 64 : `25 × 4 ÷ 12 + 10 + 20 + 6 + 10 + 10 = 64,3`.
- Quand il s'affiche, le score ne descend jamais sous 31 : `25 × 3 ÷ 12 + 0 + 6 + 6 + 10 + 3 = 31,25`. « Qualité » y vaut
  toujours 10 points.
- Doubler son volume d'une quinzaine à l'autre fait monter le score de 3 points : 10 gagnés en progression, 7 perdus en
  tolérance.

### Données et accord nécessaires

Des journaux de plusieurs mois, et une mesure de progression choisie par la personne qui valide : test de terrain répété ou
résultats de course. À regarder : si le score monte quand cette mesure s'améliore.

### Questions

- PS-1. Que doit mesurer ce nombre ? Faut-il changer son nom ?
- PS-2. Faut-il un total, ou six parts montrées sans les additionner ?
- PS-3. Les poids 25, 20, 20, 15, 10 et 10 sont-ils défendables ?
- PS-4. « Performance » donne 20 points dès 3 km, à n'importe quelle allure. Que faut-il lire à la place ?
- PS-5. « Endurance » demande 15 km à tout le monde, même pour préparer un 1 500 m. Faut-il une distance par discipline ?
- PS-6. « Qualité » ne distingue personne. Faut-il la retirer ?
- PS-7. Est-il acceptable que le score monte quand le volume double ?
- PS-8. Trois courses suffisent-elles pour afficher un score, et huit pour une confiance élevée ?

### Ce qui ferait refuser

- Le score ne suit pas la mesure de progression choisie. Seuil : à fixer par la personne qui valide.
- Il récompense une hausse de volume jugée imprudente.

## 3. Recovery Index, version 6

### Ce qu'il affirme

Un indice tiré du dernier bilan déclaré, comparé aux bilans d'avant de la même personne. Il ne mesure rien du corps. Sans
l'accord « récupération », il n'y a pas d'indice.

### Formule et source

Départ à 50, puis les points ci-dessous. Choix du projet, sauf la charge : Foster, 2001. Le repère de 7 heures de sommeil
est attribué ailleurs dans le dépôt à la National Sleep Foundation et à l'ACSM, sans référence précise.

| Situation                                                  | Points |
| ---------------------------------------------------------- | ------ |
| Fatigue au-dessus de la moyenne personnelle de plus de 0,5 | − 15   |
| Sinon, fatigue de 4 ou 5                                   | − 12   |
| Sinon                                                      | + 8    |
| Sommeil sous la moyenne personnelle de plus de 30 minutes  | − 12   |
| Sinon, sommeil de 7 heures ou plus                         | + 10   |
| Qualité du sommeil de 1 ou 2                               | − 8    |
| Qualité du sommeil de 4 ou 5                               | + 4    |
| Charge en hausse de plus de 30 % d'une semaine à l'autre   | − 10   |

La confiance est moyenne à partir de deux bilans d'avant, élevée à partir de cinq si les deux charges sont connues.

### Exemple refait à la main

- Fatigue : moyenne des cinq bilans d'avant, `(2 + 3 + 2 + 3 + 2) ÷ 5 = 2,4`. Aujourd'hui 3, soit 0,6 de plus : − 15.
- Sommeil : moyenne, `(450 + 440 + 460 + 445 + 455) ÷ 5 = 450` minutes. Aujourd'hui 421, soit 29 de moins, donc pas « plus
  de 30 », et plus de 7 heures : + 10.
- Qualité de 2 : − 8. Charge : `754 ÷ 668 = 1,13`, sous 1,3, donc rien.
- Total : `50 − 15 + 10 − 8 = 37`, affiché **37 sur 100**, confiance élevée.

À connaître :

- Avec 419 minutes de sommeil au lieu de 421, l'indice tombe à 15 : `50 − 15 − 12 − 8 = 15`. Deux minutes valent 22 points.
- L'indice va de 5 à 72, jamais jusqu'à 100 : `50 + 8 + 10 + 4 = 72` et `50 − 15 − 12 − 8 − 10 = 5`.

### Données et accord nécessaires

Des bilans quotidiens, avec un accord qui nomme ces données de santé, et une mesure de récupération prise les mêmes matins,
choisie par la personne qui valide. À regarder : si les deux montent et descendent ensemble chez une même personne.

### Questions

- RI-1. Faut-il un nombre, ou trois phrases : fatigue, sommeil, qualité ?
- RI-2. Le départ à 50 et les huit nombres de points sont-ils défendables ?
- RI-3. Un seuil franchi de peu vaut 22 points. Faut-il une règle progressive ?
- RI-4. L'indice s'arrête à 72 mais s'annonce sur 100. Faut-il changer l'échelle ?
- RI-5. Un nombre s'affiche dès le premier bilan, sans référence personnelle. Combien de bilans faut-il avant ?
- RI-6. La charge a-t-elle sa place dans un indice de récupération ?
- RI-7. Le produit garde une seconde lecture, « fatigue déclarée », avec une autre formule. Laquelle garder ?

### Ce qui ferait refuser

- L'indice ne suit pas la mesure de récupération choisie. Seuil : à fixer par la personne qui valide.
- Il est compris comme un avis médical.

## 4. Adaptive Training, version 4

### Ce qu'il affirme

Une proposition parmi quatre : reprendre peu à peu, récupérer, alléger, ou rien. Le plan ne change jamais tout seul.

### Formule et source

La première règle vraie l'emporte. Choix du projet, sauf la charge : Foster, 2001.

| Ordre | Si                                                       | Proposition                        |
| ----- | -------------------------------------------------------- | ---------------------------------- |
| 1     | Dix jours ou plus sans course                            | Une reprise progressive            |
| 2     | Fatigue de 4 ou 5 déclarée aujourd'hui                   | Une journée plus légère            |
| 3     | Charge en hausse de plus de 30 % d'une semaine à l'autre | Un allègement                      |
| 4     | Deux séances prévues ou plus sans course, sur 14 jours   | Ne pas augmenter le volume suivant |

### Exemple refait à la main

- Règle 1 : la dernière course date d'hier. Non.
- Règle 2 : la fatigue du jour est de 3. Non.
- Règle 3 : `754 ÷ 668 = 1,13`, sous 1,3. Non.
- Règle 4 : deux séances prévues sans course. Oui.

Réponse : **ne pas augmenter le volume suivant**.

À connaître : avec une fatigue de 4, la réponse devient « une journée plus légère », et les séances manquées ne sont plus
citées.

### Données et accord nécessaires

Des situations réelles, relues par des entraîneurs qualifiés qui ne voient pas la réponse du moteur : journal, séances
prévues, fatigue déclarée (donnée de santé). À regarder : combien de fois leur avis et la règle diffèrent, et lequel est le
plus prudent.

### Questions

- AT-1. L'ordre des règles est-il le bon ? Faut-il donner toutes les raisons quand plusieurs règles sont vraies ?
- AT-2. Dix jours, 4 sur 5, 30 % et deux séances : ces seuils conviennent-ils à tous les niveaux ?
- AT-3. Le produit ne demande pas si un arrêt vient d'une blessure. Faut-il alors ne rien proposer à la reprise ?
- AT-4. Une séance faite avec Strava seulement compte comme manquée, car ces sorties ne sont pas lues. Faut-il se taire ?
- AT-5. À qui cette proposition ne doit-elle jamais être montrée ?

### Ce qui ferait refuser

- Des entraîneurs qualifiés jugent la proposition imprudente dans des cas réels. Nombre de cas admis : à fixer par la
  personne qui valide.

## 5. Digital Athlete, version 6

### Ce qu'il affirme

Un portrait du journal : distances, allure médiane, dernier test validé, niveau de pratique. Il décrit un journal, pas un
corps.

### Formule et source

Aucune source publiée. Bornes : choix du projet.

- Distances : sommes sur 7 et 28 jours. Allure : médiane des 28 derniers jours, c'est-à-dire celle du milieu.
- Niveau, sur 28 jours :

| Niveau             | Règle                                        |
| ------------------ | -------------------------------------------- |
| Indéterminé        | Moins de trois courses                       |
| Début de pratique  | Moins de 20 km, ou plus lent que 6:30 par km |
| Pratique avancée   | 60 km ou plus, à 4:30 par km ou plus vite    |
| Pratique régulière | Le reste                                     |

### Exemple refait à la main

- Distance : `8 + 5 + 16 = 29` km sur 7 jours, `29 + 29 + 25 + 25 = 108` km sur 28 jours.
- Douze allures triées : 4:48, 5:00, 5:00, 5:15, 5:30, 5:30, 5:40, puis cinq fois 6:00. La médiane est entre la sixième et la
  septième : **5:35 par km**.
- 108 km à 5:35 par km : **pratique régulière**.

À connaître : une personne qui court 100 km en 28 jours à 6:31 par km est classée « début de pratique ».

### Données et accord nécessaires

Des portraits relus par des entraîneurs qui connaissent les personnes et ne voient pas le niveau calculé. L'âge et le sexe
seraient nécessaires pour savoir si le classement est juste pour tout le monde ; ce moteur ne les lit pas.

### Questions

- DA-1. Faut-il classer les personnes ? Pour les autres moteurs, le niveau ne change qu'une phrase, aucun nombre.
- DA-2. Ces bornes sont-elles défendables sans l'âge, le sexe, le terrain ni le dénivelé ?
- DA-3. Faut-il ne donner aucun niveau à une personne qui court en sentier ?
- DA-4. La médiane mélange les sorties faciles et rapides. Est-ce la bonne allure à montrer ?

### Ce qui ferait refuser

- Le niveau contredit trop souvent l'avis des entraîneurs. Seuil : à fixer par la personne qui valide.
- Il se trompe plus souvent pour un groupe : femmes, personnes plus âgées, coureurs de sentier.

## 6. Race Predictor, version 6

### Ce qu'il affirme

« Avec la même forme et les mêmes conditions, vous mettriez environ ce temps. » Un temps, une fourchette et une confiance.
Ce n'est ni une promesse, ni un intervalle statistique.

### Formule et source

- T2 = T1 × (D2 ÷ D1)^1,06. T1 et D1 : temps et distance d'un effort déjà couru ; D2 : distance visée. Publié : Riegel, 1981.
- Effort retenu : le test validé le plus récent, sinon la course du journal qui vaut le meilleur temps sur 10 km. Sont
  écartées les courses de moins de 1 500 m, plus rapides que 2:30 ou plus lentes que 12:00 par km. Choix du projet.
- Fourchette : ± 3 % si la distance visée va de la moitié au double de celle de l'effort, ± 6 % sinon, ± 8 % si l'effort a
  plus de 90 jours. Choix du projet.
- Confiance : élevée, ou moyenne dès qu'une raison la baisse. Raisons : effort de plus de 90 jours, de moins de 3 km ou avec
  du dénivelé ; distance visée sous 0,7 fois ou au-dessus de 1,5 fois celle de l'effort ; terrains notés et différents ;
  dernière course inconnue ou vieille de dix jours. Choix du projet.

### Exemple refait à la main

- Effort retenu : 5 km en 24:00, soit 1 440 secondes, il y a 17 jours. `1 440 × (10 ÷ 5)^1,06 = 3 002` secondes, soit
  **50:02**.
- Une autre course, 8 km en 40:00, vaut `2 400 × (10 ÷ 8)^1,06 = 3 040` secondes. C'est plus lent : elle n'est pas retenue.
- Fourchette, 10 km étant le double de 5 km : `3 002 × 0,97 = 2 912` et `3 002 × 1,03 = 3 092` secondes, soit **de 48:32 à
  51:32**.
- Confiance **moyenne**, pour deux raisons : la distance visée fait plus de 1,5 fois celle de l'effort, et l'effort était sur
  route alors que la course est sur sentier.

À connaître :

- Le temps ne tient pas compte du sentier : seule la confiance baisse.
- L'effort retenu était noté 7 sur 10. Ce n'était peut-être pas le mieux que la personne pouvait faire.

### Données et accord nécessaires

Des résultats de course réels, et l'estimation que le moteur donnait la veille. Pour chaque course : distance, terrain,
dénivelé, météo et effort source. À regarder : l'erreur et son sens (trop rapide ou trop lent), et la part des temps réels
qui tombent dans la fourchette, par distance, par niveau et par terrain.

### Questions

- RP-1. L'exposant 1,06 convient-il du 1 500 m au marathon, et à tous les niveaux ? Sur quelles distances se taire ?
- RP-2. Par quoi remplacer ± 3, 6 et 8 % ? Quelle part des temps réels doit tomber dans la fourchette ?
- RP-3. L'effort retenu peut être une sortie facile. Faut-il exiger un effort ressenti minimal, ou un test ?
- RP-4. Quand les terrains diffèrent, baisser la confiance suffit-il, ou faut-il ne rien estimer ?
- RP-5. À partir de quel âge un effort ne doit-il plus servir ?
- RP-6. Le mot « confiance » risque-t-il d'être compris comme une chance de réussir ?

### Ce qui ferait refuser

- L'erreur est trop grande, ou penche toujours du même côté. Seuils : à fixer par la personne qui valide.
- La fourchette contient moins de temps réels qu'attendu. Part attendue : à fixer par la personne qui valide.

## 7. Risk Monitor, version 3

### Ce qu'il affirme

Huit constats séparés sur la charge, l'effort, la fatigue et l'allure. Aucun total, aucune probabilité. Il n'annonce pas de
blessure, et l'absence de signal ne rassure sur rien.

### Formule et source

- Charge d'une course = effort ressenti × minutes. Publié : Foster, 2001.
- Rapport des charges = charge de 7 jours ÷ (charge de 28 jours ÷ 4). Publié : Gabbett, 2016. Contesté comme prédicteur de
  blessure : Impellizzeri, 2020. L'écran le dit.
- Monotonie = moyenne ÷ écart type des sept charges quotidiennes. Publié : Foster, 1998.
- Les huit seuils sont un choix du projet :

| Signal                 | S'allume si                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Journal court          | Le journal couvre moins de 28 jours                                                |
| Charge en hausse       | Plus de 30 % de plus que la semaine d'avant                                        |
| Efforts élevés répétés | Deux courses ou plus à 8 ou plus d'effort ressenti, en 7 jours                     |
| Fatigue déclarée       | 4 ou 5 aujourd'hui                                                                 |
| Rapport des charges    | Au-dessus de 1,5                                                                   |
| Interruption           | Dix jours ou plus sans course                                                      |
| Monotonie              | 2 ou plus                                                                          |
| Allure ralentie        | Allure médiane de 7 jours plus lente de plus de 8 % que celle des 21 jours d'avant |

### Exemple refait à la main

Avec l'exemple commun : **aucun signal**. Le rapport des charges et la monotonie sont annoncés « non vérifiés », car des
jours n'ont pas de course notée.

Un second exemple, avec une course par jour pendant 28 jours : 21 jours à 150 points, puis 120, 180, 240, 300, 360, 420 et
480 points.

- Charge : `120 + 180 + 240 + 300 + 360 + 420 + 480 = 2 100` points, contre `7 × 150 = 1 050` la semaine d'avant. **Signal**.
- Rapport des charges : `2 100 ÷ ((21 × 150 + 2 100) ÷ 4) = 1,6`, au-dessus de 1,5. **Signal**.
- Monotonie : la moyenne est `2 100 ÷ 7 = 300`. Les écarts à la moyenne sont 180, 120, 60, 0, 60, 120 et 180 ; la somme de
  leurs carrés est 100 800. `100 800 ÷ 7 = 14 400`, dont la racine carrée est 120. `300 ÷ 120 = 2,5`, à 2 ou plus.
  **Signal**.

À connaître :

- Le signal de monotonie s'allume ici pour des charges qui vont du simple au quadruple.
- Sept charges égales, la semaine la plus monotone possible, n'allument rien : l'écart type est nul et la division impossible.
- L'écart type divise ici par 7. En divisant par 6, la monotonie serait de 2,31. L'article de 1998 n'a pas été lu en entier :
  on ne sait pas lequel il emploie.

### Données et accord nécessaires

D'abord, ce que des personnes comprennent d'un signal et de son absence : quelques questions suffisent, sans donnée de santé.
Ensuite, si la personne qui valide le demande, des journaux suivis dans le temps avec les arrêts, douleurs et blessures : des
données de santé que le produit ne recueille pas.

### Questions

- RM-1. Écart type : faut-il diviser par 7 ou par 6 ?
- RM-2. Le rapport des charges est contesté. Faut-il le retirer ?
- RM-3. Que faut-il dire pour sept charges égales ?
- RM-4. Le rapport et la monotonie demandent une course notée chaque jour. Un jour déclaré « repos » vaut-il zéro ?
- RM-5. Lesquels des huit seuils sont défendables ?
- RM-6. Est-il utile d'afficher un signal sans dire quoi faire ?

### Ce qui ferait refuser

- Un signal est compris comme une blessure à venir, ou son absence comme un feu vert. Part acceptable : à fixer par la
  personne qui valide.
- Les signaux s'allument si souvent qu'on ne les lit plus. Fréquence acceptable : à fixer par la personne qui valide.

## 8. Data Hub, version 5

### Ce qu'il affirme

Combien de sorties contient le journal, leurs totaux, leurs dates et leur origine. Il compte, il n'interprète rien.

### Formule et source

Aucune source publiée. Règles : choix du projet.

- Toutes les activités comptent, pas seulement la course. Strava est laissé de côté et compté à part.
- Deux sorties n'en font qu'une si elles viennent du même fichier, ou si leurs heures se chevauchent de plus de la moitié de
  la plus courte. Sans heure de départ : même jour, à 50 m et 60 secondes près.
- Un total n'est donné que si toutes les sorties ont la mesure.

### Exemple refait à la main

- Le doublon : 8 km en 44:00 et 8,03 km en 44:15 le même jour, soit 30 m et 15 secondes d'écart.
- Sorties lues : `12 + 1 + 1 = 14`, soit douze courses, une marche et un doublon. **13 dans les totaux**, 1 doublon, 1 sortie
  Strava laissée de côté.
- Distance : `108 + 4 = 112` km.
- Durée : `44 + 25 + 96 + 40 + 36 + 90 + 42 + 24 + 72 + 44 + 30 + 68 = 611` minutes de course, et `611 + 50 = 661` minutes en
  tout, soit **11 h 01**.

### Données et accord nécessaires

Des journaux recomptés à la main par la personne à qui ils appartiennent. À regarder : tout écart.

### Questions

- DH-1. Deux vraies sorties très proches, le même jour et sans heure de départ, comptent pour une. 50 m et 60 secondes
  sont-ils les bons écarts ?
- DH-2. Faut-il additionner la marche, le vélo et la course dans un même total ?
- DH-3. Une distance de zéro est lue comme une distance manquante. Est-ce juste pour une séance sans distance ?

### Ce qui ferait refuser

- Un total diffère du compte à la main sans explication. Écart admis : à fixer par la personne qui valide.

## Questions communes

- CO-1. « Charge en hausse » compare deux quinzaines pour Performance Score et deux semaines pour les autres. Dans l'exemple,
  `1 422 ÷ 1 218 = 1,17` et `754 ÷ 668 = 1,13`. Un même journal peut être stable pour l'un et en hausse pour les autres. Quelle
  période garder ?
- CO-2. Le seuil de 30 % est le même pour tout le monde. Est-il défendable, y compris pour un très petit volume ?
- CO-3. Pour qui faut-il ne rien afficher ? Par exemple : grossesse, blessure en cours, mineurs, para-athlètes.
- CO-4. Un jour sans course notée est « inconnu », jamais « repos ». Est-ce le bon choix ?

## Décision

Rien n'est rempli : aucune personne n'a encore répondu. Écrire « accepté », « accepté avec changements » ou « refusé ». Une
décision vaut pour la version lue : si un nombre change ensuite, elle est à reprendre.

| Moteur            | Version | Décision   | Conditions ou réserves | Nom, qualité et date |
| ----------------- | ------- | ---------- | ---------------------- | -------------------- |
| Intelligence      | 7       | en attente |                        |                      |
| Performance Score | 5       | en attente |                        |                      |
| Recovery Index    | 6       | en attente |                        |                      |
| Adaptive Training | 4       | en attente |                        |                      |
| Digital Athlete   | 6       | en attente |                        |                      |
| Race Predictor    | 6       | en attente |                        |                      |
| Risk Monitor      | 3       | en attente |                        |                      |
| Data Hub          | 5       | en attente |                        |                      |

## Sources

Articles cités dans le dépôt. Ils n'ont pas été relus pour écrire ce dossier.

- Riegel PS. Athletic records and human endurance. American Scientist, 1981.
- Foster C. Monitoring training in athletes with reference to overtraining syndrome. Med Sci Sports Exerc, 1998.
- Foster C et coll. A new approach to monitoring exercise training. J Strength Cond Res, 2001.
- Gabbett TJ. The training-injury prevention paradox. Br J Sports Med, 2016.
- Impellizzeri FM et coll. Acute:chronic workload ratio: conceptual issues and fundamental pitfalls. Int J Sports Physiol
  Perform, 2020.

## Pour l'équipe

`tests/unit/sci04-dossier.test.ts` lit les tableaux de ce document, joue les huit moteurs et compare leurs réponses aux
résultats écrits ici. Entrées, unités, abstentions et limites de chaque moteur : [fiches](fiches-huit-moteurs.md). Versions
passées et entrées pas encore lues : [formules](formules-huit-moteurs.md).
