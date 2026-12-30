# Formules des huit moteurs

Relevé du code le 30 décembre 2026. Il dit ce que chaque moteur calcule, d'où viennent ses nombres et ce qu'il ne sait
pas. **Aucun moteur n'est validé scientifiquement.** Un résultat est une estimation tirée de déclarations, jamais une
mesure ni un diagnostic. Détail par moteur : [fiches](fiches-huit-moteurs.md), tirées du contrat écrit dans le code
(`lib/intelligence/contrat.ts`) et vérifiées par un test ; état : [tableau de maturité](../maturite.md). Pour une personne
qualifiée qui ne connaît pas le code : [dossier de validation](dossier-validation-externe.md).

Versions (`lib/intelligence/version.ts`) : Intelligence 7, Digital Athlete 6, Race Predictor 6, Performance Score 5,
Recovery Index 6, Risk Monitor 3, Adaptive Training 4, Data Hub 5. Les valeurs attendues et les tests qui les rejouent
sont dans [SCI-03](sci03-scenarios-executables.md).

Une version monte dès que, pour les mêmes entrées, un nombre, un état, un code ou une confiance rendus changent. Un champ
ajouté ou une phrase corrigée ne la fait pas monter.

« Publié » : la formule vient d'une publication. « Choix du projet » : le nombre a été choisi pendant le développement,
sans étude à l'appui ; il est à revoir par une personne qualifiée.

## Règles communes

- Sorties Strava, doublons, autres sports et dates futures écartés (`lib/intelligence/filtres.ts`). Data Hub fait
  exception : il compte toutes les activités, et les doublons à part.
- Charge d'une séance : effort ressenti (1 à 10) × minutes. Publié : Foster et coll., 2001. Un effort ou une durée absents
  rendent la charge de toute la fenêtre inconnue ; elle n'est pas remplacée par zéro.
- « Hausse de charge » n'a pas la même fenêtre partout : 14 jours contre les 14 d'avant pour Performance Score, 7 jours
  contre les 7 d'avant pour Recovery Index, Risk Monitor et Adaptive Training. Un même journal peut donc être « stable »
  pour l'un et « en hausse » pour les autres. À trancher par une personne qualifiée.
- Distances en mètres, durées en secondes, jours à l'heure de Montréal.

## Observé, estimé, recommandé

La page Intelligence met un mot devant chaque chiffre, en français et en anglais. Le mot vient du contrat, jamais de
l'écran ; `tests/unit/sci04-natures.test.ts` refuse un nombre sans mot ou sous le mauvais mot.

| Mot        | Sens                                                                                     | Exemples                               |
| ---------- | ---------------------------------------------------------------------------------------- | -------------------------------------- |
| Observé    | Noté, déclaré ou mesuré par un test, puis compté tel quel. Une erreur de saisie y reste. | distance, durée, fatigue déclarée      |
| Estimé     | Calculé par une formule ou un classement à partir de ce qui est observé.                 | score, charge, temps de course, niveau |
| Recommandé | Proposé par une règle. Rien ne change sans la personne.                                  | allègement proposé                     |
| Règle      | Nombre fixé d'avance, le même pour tout le monde : formule publiée ou choix du projet.   | exposant 1,06, seuil de 30 %, 28 jours |

Une charge était écrite « enregistrée » ; elle est calculée (effort × minutes), donc « estimée ». Le dénivelé de
l'effort source se lisait parmi les hypothèses ; il est noté par la personne, donc montré comme observé. Un signal qui
n'a pas pu être vérifié est nommé avec sa raison, au lieu de disparaître.

## 1. Intelligence — `moteur.ts`

Réunit les sept lectures et reprend la proposition d'Adaptive Training. Aucune formule propre. Limite : n'applique rien.

Version 6 : le nombre de sorties Strava non lues s'arrête au jour de la lecture.

Version 7 : reprend les motifs de Race Predictor 6, quand aucun effort ne convient ou quand les terrains diffèrent. Mêmes
nombres.

## 2. Digital Athlete — `athlete-numerique.ts`

- Sommes de distance sur 7 et 28 jours, allure médiane sur 28 jours, dernier test validé. Discipline et objectif : profil
  de coureur.
- Niveau, sur 28 jours : indéterminé sous 3 séances ; débutant sous 20 km ou au-delà de 6:30/km ; avancé à partir de 60 km
  et à 4:30/km ou plus vite ; régulier sinon. Choix du projet.
- Limite : le niveau ignore l'âge, le sexe, le terrain et le dénivelé. Un coureur de sentier peut être mal classé.

- Version 4 : « doublon ignoré » ne regarde plus que les courses autorisées ; deux copies Strava n'y changent rien.
- Version 5 : une sortie Strava datée d'après le jour lu n'est plus comptée parmi les exclusions.
- Version 6 : si le groupe de tests de rang maximal (date, protocole) contient des mesures contradictoires, aucun test plus ancien ne lui est substitué. Le groupe à vérifier est indiqué.

## 3. Race Predictor — `prediction-course.ts`

- T2 = T1 × (D2 / D1)^1,06. Publié : Riegel, 1981. Hypothèse : même forme, mêmes conditions.
- Effort retenu : le test validé le plus récent, sinon le meilleur équivalent 10 km du journal. Refus sous 1 500 m et hors
  de 2:30 à 12:00/km. Choix du projet.
- Fourchette : ± 3 % si la cible fait entre la moitié et le double de la source, ± 6 % sinon, ± 8 % si l'effort a plus de
  90 jours. Choix du projet ; ce n'est pas un intervalle statistique.
- Limite : dénivelé, météo et terrain ne sont pas dans le calcul. Un dénivelé noté, ou deux terrains notés et différents,
  baissent seulement la confiance.
- Confiance : élevée, sauf si une raison la baisse à moyenne. Elle décrit les données lues, pas une chance de réussir le
  temps. Bornes : choix du projet.

| La confiance baisse si                                                         | Code                       |
| ------------------------------------------------------------------------------ | -------------------------- |
| l'effort a plus de 90 jours                                                    | `effort-ancien`            |
| la distance visée fait moins de 0,7 fois ou plus de 1,5 fois celle de l'effort | `distance-eloignee`        |
| l'effort fait moins de 3 km                                                    | `effort-moins-de-3km`      |
| l'effort a un dénivelé noté                                                    | `effort-avec-denivele`     |
| l'effort et la course visée ont deux terrains notés, et différents             | `terrain-different`        |
| la date de la dernière course n'est pas connue                                 | `interruption-inconnue`    |
| la dernière course date de dix jours ou plus                                   | `reprise-confiance-baisse` |

Version 4 : mêmes nombres et mêmes confiances. Quatre de ces baisses étaient muettes : la distance, l'effort court, le
dénivelé et la dernière course inconnue. Chaque raison s'affiche sous l'estimation, dans Intelligence et au laboratoire.

Version 5 : un groupe de tests admissibles contradictoires du même jour et protocole au rang maximal est refusé. Aucun
ancien test ne lui est substitué. Le meilleur effort admissible du journal sert de repli, sinon l'estimation reste vide.
Le protocole et la date à vérifier sont affichés en français et en anglais même sans estimation. Ce motif ne modifie pas
la confiance mathématique de l'effort de repli.

Version 6 : mêmes nombres. Sans effort utilisable, le motif était « l'estimation suit la formule de Riegel », alors qu'il
n'y a pas d'estimation. Il dit maintenant ce qui manque : `effort-absent`, ou `cible-absente` pour la distance visée.
Entre deux courses de même date, distance et durée dont une seule a du dénivelé, l'ordre du journal décidait de la
confiance. La course dénivelée est maintenant toujours retenue, et le dit. Le terrain de la course visée vient de
l'objectif qui la représente, celui de l'effort vient du journal. S'il en manque un, rien n'est comparé : un test validé
n'a pas de terrain noté, une course visée écrite au laboratoire non plus. Le même temps est rendu dans tous les cas.

## 4. Performance Score — `performance-score.ts`

Les six composantes sont exigées. S'il en manque une, il n'y a pas de score. Poids et seuils : choix du projet.

| Composante  | Poids | Calcul                                                                             |
| ----------- | ----- | ---------------------------------------------------------------------------------- |
| Régularité  | 25 %  | séances sur 28 jours / 12, au plus 1                                               |
| Progression | 20 %  | 0,5 + (distance des 14 derniers jours − 14 jours d'avant) / (2 × 14 jours d'avant) |
| Performance | 20 %  | 1 si une course fait au moins 3 km, sinon 0,3                                      |
| Endurance   | 15 %  | 1 si une course fait au moins 15 km, sinon 0,4                                     |
| Qualité     | 10 %  | 1 si toutes les séances ont un effort ressenti ; sinon composante absente          |
| Tolérance   | 10 %  | 0,3 si la charge augmente de plus de 30 % d'une quinzaine à l'autre, sinon 1       |

Confiance : élevée à partir de huit courses sur 28 jours, moyenne sinon. Choix du projet.

Limites : « performance » ne mesure aucune vitesse. Un spécialiste du 1 500 m perd 9 points faute de sortie de 15 km. Le
score décrit surtout l'assiduité au journal. Quand il s'affiche, il va de 31 à 100, et « qualité » y vaut toujours 10
points. Doubler son volume d'une quinzaine à l'autre le fait monter de 3 points : 10 gagnés en progression, 7 perdus en
tolérance. À trancher par une personne qualifiée.

Version 5 : même calcul. L'absence de course de 3 km, qui retire 14 points, a maintenant sa propre explication.

## 5. Recovery Index — `recovery-index.ts`

Accord « récupération » exigé. Fatigue, durée et qualité du sommeil du dernier bilan exigées. Départ à 50, puis (choix du
projet) :

| Situation                                                  | Points |
| ---------------------------------------------------------- | ------ |
| Fatigue au-dessus de la moyenne personnelle de plus de 0,5 | −15    |
| Sinon, fatigue de 4 ou 5                                   | −12    |
| Sinon                                                      | +8     |
| Sommeil sous la moyenne personnelle de plus de 30 minutes  | −12    |
| Sinon, sommeil d'au moins 7 heures                         | +10    |
| Qualité du sommeil de 1 ou 2                               | −8     |
| Qualité du sommeil de 4 ou 5                               | +4     |
| Charge en hausse de plus de 30 %                           | −10    |

Le résultat va de 5 à 72, jamais jusqu'à 100.

Confiance : une catégorie de couverture, pas une probabilité. Elle suit la moins remplie des deux références, fatigue et
durée du sommeil : insuffisante sous deux mesures valides, moyenne à partir de deux, élevée à partir de cinq si les deux
charges sont connues. Ces nombres sont un choix du projet. Avec une confiance insuffisante, l'indice reste affiché : il ne
repose alors que sur le bilan du jour, sans référence personnelle solide. Garder ou retirer ce nombre dès le premier bilan
est une décision à prendre avec une personne qualifiée. Détail et exemples :
[couverture des références](recovery-couverture-reference.md).

Version 6 : même calcul des points. Un bilan sans mesure valide ne compte plus dans la confiance ni comme référence.

Une seconde lecture, « fatigue déclarée » (`recuperation.ts`), utilise
une autre formule sur trois bilans : 100 − (fatigue récente − 1) / 4 × 100 + (moyenne − fatigue récente) × 10. Les deux
portent des noms distincts ; choisir l'une ou l'autre revient à une personne qualifiée.

## 6. Risk Monitor — `risque.ts`

Signaux indépendants, sans total ni probabilité : hausse de charge de plus de 30 % ; deux séances ou plus à effort élevé ;
fatigue déclarée de 4 ou 5 ; rapport 7/28 jours au-dessus de 1,5 ; dix jours sans séance ; monotonie de 2 ou plus ; allure
ralentie ; journal de moins de 28 jours.

- Rapport 7/28 jours = charge de 7 jours / (charge de 28 jours / 4). Publié : Gabbett, 2016 ; contesté comme prédicteur de
  blessure par Impellizzeri et coll., 2020.
- Monotonie = moyenne / écart type des 7 charges quotidiennes. Publié : Foster, 1998.
- Seuils de 30 %, de dix jours et de deux séances : choix du projet.
- Le laboratoire lit les mêmes mesures (`mesures-risque.ts`) et le même moteur : même journal, mêmes signaux, mêmes
  phrases. Une exception, dite à l'écran : la fatigue déclarée est une donnée de santé, le laboratoire ne la lit pas.
- Un signal que les données ne permettent pas de vérifier est nommé avec sa raison (`signauxNonCalcules`), sans changer
  les signaux rendus : semaine de charge inconnue, jour sans course notée, effort non noté, fatigue non déclarée.
- Sept charges quotidiennes égales n'ont pas de monotonie : l'écart type est nul. L'écart type divise par 7, le nombre de
  jours. À trancher par une personne qualifiée.
- La phrase de la monotonie disait « charges très semblables », même pour des charges de 120 à 480. Elle dit maintenant le
  calcul : une moyenne d'au moins deux fois l'écart type. Même signal, même version.
- Limite : l'absence de signal ne rassure sur rien. Aucun signal ne prédit une blessure.

## 7. Adaptive Training — `adaptatif.ts`

Première règle vraie : dix jours sans séance, reprise progressive ; fatigue de 4 ou 5, journée plus légère ; charge en
hausse de plus de 30 %, allègement ; deux séances prévues manquées en 14 jours, pas d'augmentation. Choix du projet.
Chaque réponse donne son motif : la règle qui l'emporte, ou ce qui manque pour répondre. Limites : une sortie Strava ne
compte pas comme séance faite ; rien n'est modifié dans le plan.

## 8. Data Hub — `hub.ts`

Sommes et comptes par source. Une distance ou une durée absente rend le total inconnu. Limite : aucune montre reliée.
Version 4 : une sortie datée de demain (la saisie l'admet, pour les voyages) ne compte qu'à partir de sa date, comme dans
les autres moteurs. Version 5 : mêmes nombres ; un total inconnu dit ce qui manque, la distance ou la durée.

## Entrées attendues et pas encore lues

Une entrée n'est ajoutée que si elle se lit sans coefficient ni seuil nouveau. Relevé du 30 décembre 2026.

| Moteur            | Entrée                              | Lisible sans coefficient nouveau ?                                                                                  | Fait ?                                                                                             |
| ----------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Race Predictor    | Terrain de l'effort et de la course | Oui : deux terrains notés et différents sont une raison de moindre confiance                                        | **Oui**, sans corriger le temps                                                                    |
| Race Predictor    | Dénivelé de la course visée         | Oui, pour le dire seulement                                                                                         | Non : le produit ne le demande pas. Il faut une colonne et une question de plus                    |
| Race Predictor    | Météo                               | Non : aucune donnée, et la corriger demanderait un coefficient                                                      | Non                                                                                                |
| Digital Athlete   | Volume visé et disponibilités       | Oui : il suffirait de les montrer                                                                                   | Non : la politique de confidentialité annonce le profil pour l'Académie. Elle doit le dire d'abord |
| Digital Athlete   | Habitudes                           | Ce que la personne court est déjà lu dans le journal. Le volume du profil est un but, pas une habitude              | Déjà lu                                                                                            |
| Digital Athlete   | Préférences                         | Aucune question ne les demande                                                                                      | Non                                                                                                |
| Performance Score | Tests validés et discipline         | Non : il faudrait un poids pour les tests et une norme par discipline                                               | Non                                                                                                |
| Recovery Index    | Fréquence cardiaque et variabilité  | Non : il faudrait une référence et un seuil. La variabilité n'est pas recueillie ; la fréquence a son propre accord | Non                                                                                                |
| Risk Monitor      | Antécédents de blessure             | Non : une donnée de santé, sans règle qui s'en serve                                                                | Volontairement non                                                                                 |
| Adaptive Training | Contenu des séances prévues         | Lisible, mais aucune règle ne s'en sert : dire qu'une séance est trop dure demanderait un seuil                     | Non                                                                                                |
| Data Hub          | Montres                             | Non : un service extérieur, un compte et un accord                                                                  | Non                                                                                                |

`tests/partages/sci04-entrees.ts` joue la lecture du terrain sur les deux stockages, et vérifie que ni le volume visé, ni
les disponibilités, ni l'historique, ni le nom ou la note d'une course visée n'arrivent aux moteurs.

## Sources

- Riegel PS. Athletic records and human endurance. _American Scientist_, 1981.
- Foster C. Monitoring training in athletes with reference to overtraining syndrome. _Med Sci Sports Exerc_, 1998.
- Foster C et coll. A new approach to monitoring exercise training. _J Strength Cond Res_, 2001.
- Gabbett TJ. The training-injury prevention paradox. _Br J Sports Med_, 2016.
- Impellizzeri FM et coll. Acute:chronic workload ratio: conceptual issues and fundamental pitfalls. _Int J Sports Physiol
  Perform_, 2020.

Références reprises de `validation-scientifique-moteurs.md`. Les articles n'ont pas été relus pour ce relevé.
