# Validation scientifique des moteurs BENEX ATHLETIC

Date : 26 décembre 2026. Versions et règles remises à jour le 29 décembre 2026.  
Périmètre : les huit moteurs propriétaires assemblés dans `lib/intelligence/`.  
Nature : estimation d’entraînement. **Aucun de ces calculs n’est un avis médical, un diagnostic, ni une prédiction de blessure.**

## Avertissement non médical

Les scores, indices, chronos, signaux et propositions décrits ici aident à lire un journal d’entraînement. Ils ne remplacent pas un professionnel de la santé. Une douleur, une blessure, un malaise ou une reprise après blessure relèvent d’un avis clinique. Le moteur peut seulement proposer une reprise progressive, sans promettre un retour à la charge d’avant.

Les données Strava n’entrent jamais dans ces calculs (`usageIaAutorise`). La fréquence cardiaque n’est pas lue. Les bilans de récupération n’entrent que si l’accord `recuperation` est actif.

## Méthodologie

1. Chaque moteur est une fonction pure. La date du jour est fournie par l’appelant. Deux appels avec les mêmes entrées rendent le même résultat.
2. Les séances retenues sont des courses autorisées, non doublons, datées au plus tard le jour du calcul, avec une distance strictement positive.
3. Une valeur absente (RPE, sommeil, fatigue) n’est jamais traitée comme un zéro.
4. Les facteurs explicatifs portent un code stable et un libellé français et anglais (`lib/intelligence/facteurs.ts`).
5. Les cas limites ci-dessous sont exercés par `tests/unit/intelligence.test.ts` et `tests/unit/intelligence-moteurs.test.ts`.
6. Une formule qui change incrémente la version du moteur (`lib/intelligence/version.ts`).

Cette validation est une vérification d’ingénierie et de cohérence avec des méthodes publiées. Ce n’est pas une étude clinique, ni une validation sur une cohorte BENEX.

Un test technique n’est pas une validation scientifique. `tests/unit/references-moteurs.test.ts` compare cinq moteurs (récupération, adaptation, risque, athlète numérique, hub) à des calculs faits à la main et à une seconde écriture de la règle. Il prouve que le code applique la règle écrite, pas que la règle est juste pour une personne.

## Hypothèses communes

- Le journal autorisé décrit assez bien la pratique récente pour une lecture d’entraînement.
- L’effort ressenti (RPE de 1 à 10) est déclaré par l’athlète.
- Une estimation de chrono suppose une forme et des conditions comparables.
- Un débutant, un athlète régulier et un athlète avancé peuvent partager les mêmes formules ; seuls les libellés de niveau et certaines propositions changent.
- Une interruption de dix jours ou plus déclenche une proposition de reprise, pas un constat de guérison.

## Références physiologiques et méthodologiques

| Sujet                    | Référence                                                                                                                                                                                                                  | Usage dans BENEX                                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Charge interne           | Foster C. et al. A new approach to monitoring exercise training. _J Strength Cond Res._ 2001. Session-RPE = RPE × durée en minutes.                                                                                        | Charge des fenêtres de 7, 14 et 28 jours. Une durée ou un RPE manquant rend la séance inconnue. Jamais une somme de RPE. Une comparaison n’utilise que l’état `complete`. |
| Monotonie                | Foster C. Monitoring training in athletes with reference to overtraining syndrome. _Med Sci Sports Exerc._ 1998.                                                                                                           | Monotonie = moyenne / écart-type des 7 charges quotidiennes. Indicateur de régularité, pas une mesure de fatigue physiologique.                                           |
| Modèle fitness-fatigue   | Banister EW. Modeling elite athletic performance. 1991.                                                                                                                                                                    | Cadre conceptuel : une charge aiguë se compare à une charge chronique. Le produit n’implémente pas le modèle impulsion-réponse complet.                                   |
| Rapport aigu / chronique | Gabbett TJ. The training-injury prevention paradox. _Br J Sports Med._ 2016. Limites : Impellizzeri FM et al. Acute:chronic workload ratio. _Int J Sports Physiol Perform._ 2020 ; Lolli L et al. _Br J Sports Med._ 2019. | ACWR = charge 7 jours / (charge 28 jours / 4), seulement si 28 jours de charge quotidienne sont calculables. **Ce rapport n’est pas un prédicteur fiable de blessure.**   |
| Prédiction de chrono     | Riegel PS. Athletic records and human endurance. _American Scientist._ 1981. T2 = T1 × (D2 / D1)^1,06.                                                                                                                     | Formule unique du Race Predictor.                                                                                                                                         |
| Équivalent documenté     | Daniels J. _Daniels’ Running Formula._ VDOT, tables d’équivalence d’effort.                                                                                                                                                | Méthode équivalente reconnue, non affichée en parallèle, pour éviter deux chronos contradictoires.                                                                        |
| Sommeil                  | National Sleep Foundation / ACSM : environ 7 h comme repère de population chez l’adulte.                                                                                                                                   | Seuil de 420 minutes seulement si aucune référence personnelle n’existe encore. La moyenne personnelle prime dès qu’elle existe.                                          |

Les pondérations du Performance Score (régularité 25 %, progression 20 %, performance 20 %, endurance 15 %, qualité 10 %, tolérance 10 %) sont des **choix d’ingénierie documentés**, pas des coefficients issus d’une régression clinique.

## Les huit moteurs

### 1. RUNAX Intelligence Engine (`lib/intelligence/moteur.ts`, version 7)

Agrège les sept autres moteurs. Exclut Strava avant tout calcul. Produit un instantané déterministe, les versions, les charges, l’ACWR lorsqu’il est calculable, et l’avertissement non médical. Un bilan futur n’entre ni dans l’indice, ni dans l’adaptation, ni dans les signaux. Un jour d’entraînement sans charge calculable empêche la monotonie : ce jour n’est pas traité comme un zéro.

### 2. RUNAX Performance Score (`lib/intelligence/performance-score.ts`, version 5)

Sans trois courses autorisées sur 28 jours, le score reste vide. Le score est borné entre 0 et 100. Les six composantes sont exigées : aucune renormalisation. Un RPE ou une durée manquants rendent le score `null` et la confiance `insuffisante`. Le niveau `debutant` / `regulier` / `avance` est descriptif : volume des 28 jours et allure médiane. Il ne classe pas la santé.

Cas limites : journal trop court ; Strava et doublons ignorés ; débutant sans sortie de 15 km (l’endurance reste partielle, sans en faire un défaut) ; hausse de charge de plus de 30 % (tolérance 0,3) ; durée absente (score incomparable, jamais un score plus haut).

### 3. RUNAX Recovery Index (`lib/intelligence/recovery-index.ts`, version 6)

Sans accord, l’indice reste vide, même si des bilans existent. Avec accord, le dernier bilan est comparé à la moyenne personnelle. Sans historique, la confiance est insuffisante. L’indice va de 5 à 72. S’il manque la fatigue, la durée ou la qualité du sommeil au dernier bilan, l’indice reste vide : aucune valeur n’est inventée. Un bilan sans mesure valide ne compte pas dans la confiance.

Cas limites : bilan futur ignoré ; champs manquants signalés ; fatigue au-dessus de la référence ; sommeil sous la référence ; charge en hausse.

### 4. RUNAX Adaptive Training (`lib/intelligence/adaptatif.ts`, version 4)

Produit une proposition (`aucune`, `alleger`, `recuperer`, `reprendre`), ou `indisponible` si une donnée nécessaire n’est pas connue. `appliquee` reste toujours faux. Priorité : interruption ≥ 10 jours, puis fatigue déclarée ≥ 4, puis hausse de charge > 30 %, puis au moins deux séances manquées en 14 jours.

La reprise après interruption ou après blessure n’est pas une promesse médicale.

### 5. RUNAX Digital Athlete (`lib/intelligence/athlete-numerique.ts`, version 6)

Représentation statistique : séances, mètres, volumes 7 et 28 jours, allure médiane, niveau descriptif, dernier test validé par un humain. Ce n’est pas un double biologique.

### 6. RUNAX Race Predictor (`lib/intelligence/prediction-course.ts`, version 6)

Un test validé est préféré à un effort du journal. Sinon, l’effort autorisé dont l’équivalent Riegel sur 10 km est le plus rapide est retenu. L’estimation est refusée si la distance source est inférieure à 1 500 m, si l’allure sort de 2:30 à 12:00 par km, ou si les données viennent de Strava.

Fourchette : 3 % si le rapport des distances est entre 0,5 et 2 ; 6 % sinon ; 8 % si l’effort a plus de 90 jours. Chaque raison qui baisse la confiance est donnée : effort de plus de 90 jours, distance éloignée, effort de moins de 3 km, dénivelé, dernière course inconnue ou vieille de dix jours. Ces bornes sont un choix du projet.

Invariant : sur la même distance, Riegel rend le temps source.

### 7. RUNAX Risk Monitor (`lib/intelligence/risque.ts`, version 3)

Signaux prudents : historique court, hausse de charge, RPE élevé, fatigue déclarée, ACWR > 1,5, reprise après interruption, monotonie ≥ 2, allure ralentie de plus de 8 %. Une mesure inconnue ou impossible n’allume aucun signal. Chaque signal porte `diagnostic: false`. L’absence de signal n’est pas une assurance.

### 8. RUNAX Data Hub (`lib/intelligence/hub.ts`, version 5)

Lit le journal en mètres, secondes, jour civil `America/Montreal`. Compte les sources, les doublons et les séances retenues. Exclut Strava même si l’appelant l’a laissé passer. Une distance ou une durée absente laisse le total correspondant vide, jamais à zéro. Une sortie datée d’après le jour lu ne compte qu’à partir de sa date.

## Cas de test vérifiés

| Cas                                                                  | Attendu                                                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Moins de 3 courses sur 28 jours                                      | Score `null`, confiance insuffisante                                                          |
| Sortie Strava mêlée au journal                                       | Volume, hub, score et prédiction inchangés ; `stravaExclues` incrémenté                       |
| Même entrée, deux assemblages                                        | Instantanés égaux                                                                             |
| Accord récupération absent                                           | Indice vide, facteur `accord-recuperation-absent`                                             |
| Dernier bilan sans fatigue, sommeil ni qualité                       | Indice `null`, facteur `bilan-sans-mesure`                                                    |
| Dernier bilan avec une ou deux mesures seulement                     | Indice `null`, facteur `donnees-recuperation-partielles`                                      |
| Bilan futur avec fatigue forte                                       | Ignoré : adaptation et signaux ne lisent que le bilan du jour                                 |
| Jour d’entraînement sans RPE                                         | Monotonie non calculée ; le jour n’est pas une charge nulle                                   |
| Hub sans distance                                                    | `metres` reste `null`                                                                         |
| Fatigue au-dessus de la moyenne personnelle                          | Facteur `fatigue-au-dessus-de-la-reference`                                                   |
| 10 km en 40:00 vers 10 km                                            | Estimation 2 400 s, fourchette 3 %                                                            |
| Effort de 800 m                                                      | Prédiction refusée                                                                            |
| Allure plus rapide que 2:30 / km                                     | Prédiction refusée                                                                            |
| Test humain validé plus rapide que la dernière sortie                | Source `test-valide`                                                                          |
| Plus de 10 jours sans séance                                         | Adaptation `reprendre`, sans application automatique                                          |
| Question santé au coach                                              | Orientation vers un professionnel, `diagnostic: false`                                        |
| Charge 7 j / charge 28 j : 28 jours de charge quotidienne calculable | ACWR calculé ; au-delà de 1,5, signal prudent. Si une journée est absente, ACWR indisponible. |

## Limites

- L’ACWR, la monotonie et la hausse de 30 % décrivent la charge. Ils ne prédisent pas une blessure.
- Question ouverte : la monotonie divise par 7 pour l’écart type. L’article de Foster (1998) n’a pas été lu en entier : seul un extrait de son résumé l’a été, et il ne précise pas ce calcul. Si l’article divise par 6, la monotonie serait environ 7 % plus basse, et le seuil de 2 ne dirait plus la même chose.
- Riegel ignore le relief, le vent, la chaleur, le dénivelé et la spécificité de la distance.
- Le VDOT n’est pas calculé dans cette version ; il est cité comme équivalent documenté.
- Le modèle de Banister n’est pas ajusté individu par individu.
- Un journal incomplet baisse la confiance ; il n’est pas comblé par une valeur inventée.
- Le coach suit des règles écrites. Aucun modèle externe n’est appelé.
- Aucune donnée réelle d’athlète n’a servi à cette validation. Les tests utilisent des séances fictives.

## Traçabilité

- Code : `lib/intelligence/`
- Tests : `tests/unit/intelligence.test.ts`, `tests/unit/intelligence-moteurs.test.ts`, `tests/unit/references-moteurs.test.ts`
- Méthodes déjà enregistrées : `docs/sports-science-methodology.md`, `lib/performance-lab/methodes.ts`
- Versions : `lib/intelligence/version.ts`, comparées à ce document par `tests/unit/versions-moteurs-documents.test.ts`
