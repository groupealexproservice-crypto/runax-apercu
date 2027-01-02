# Dossier de validation — deux lectures de récupération (D10)

Destinataire : personne qualifiée en sciences du sport ou en physiologie de l’exercice.  
Relevé : 2 janvier 2027. Agent : GROK-04. Branche : `grok/science-recuperation`. Départ : `a2958a1ed686583e6bab317457927dd79974b190` (PR nº 43).  
Statut du choix : **en attente de validation par une personne qualifiée**.

Aucun moteur n’est déclaré scientifiquement validé. Les tests logiciels prouvent le comportement du code, pas la validité clinique ou physiologique des coefficients.

## 1. Question posée

Sur le même jeu combiné (8 sorties, jour `2026-12-26`), deux lectures rendent 45 et 67. Il faut dire s’il s’agit du même indicateur, documenter les deux méthodes, et recommander soit une source canonique unique, soit une distinction explicite. La valeur la plus favorable à l’athlète ne doit jamais être choisie par défaut.

## 2. Chemins réellement lus

Les chemins parfois cités `lib/performance-lab/recovery-index.ts` et `lib/science/recuperation.ts` n’existent dans aucune branche lue pour ce dossier. Les valeurs 45 et 67 sont produites par :

| Lecture | Fichier réel                         | Fonction                                                                              |
| ------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| 45      | `lib/intelligence/recovery-index.ts` | `indiceRecuperation({ accord, bilans, aujourdhui, chargeRecente, chargePrecedente })` |
| 67      | `lib/intelligence/recuperation.ts`   | `indiceRecuperation(bilans, aujourdhui, accord)`                                      |

Travail déjà présent, non dupliqué ici comme s’il était nouveau : la PR nº 43 a déjà nommé l’indice contrat « Indice de fatigue déclarée » et a montré que 45 et 67 ne convergent pas (`docs/science/matrice-validation-8-moteurs.md`, `tests/unit/audit-8-moteurs-recuperation-distinction.test.ts`). Le présent dossier ajoute la décomposition arithmétique, les références publiées vérifiables, le domaine de validité, l’impact adaptatif, et les questions à trancher.

## 3. Jeu identique

Jour `2026-12-26`. Bilans déclarés :

- 20 déc. : fatigue 2, sommeil 450 min, qualité 4
- 21 déc. : fatigue 2, sommeil 440 min, qualité 4
- 22 déc. : fatigue 3, sommeil 420 min, qualité 3

Huit sorties : 10 déc. 8 000 m / 2 400 s / RPE 4 / saisie ; 14 déc. 16 000 m / 4 800 s / RPE 5 / fichier ; 18 déc. 10 000 m / 3 000 s / RPE 6 / direct ; 20 déc. doublon ; 22 déc. 12 000 m / 3 600 s / RPE 5 / connecteur ; 23 déc. marche ; 24 déc. Strava ; 25 déc. 9 000 m / 2 700 s / RPE 5 / saisie.

Charge Foster du jeu combiné déjà consignée par la PR nº 43 : récente 525, précédente 700. Sur la tête `a2958a1e`, la page intelligence somme encore les RPE (récente 10, précédente 11). Dans les deux cas, la hausse de 30 % n’est pas atteinte, et l’indice composite reste 45.

## 4. Méthode A — indice composite du dernier bilan (valeur 45)

### Finalité observée dans le code

Instantané du dernier bilan à date ≤ aujourd’hui. Lit fatigue, sommeil, qualité de sommeil, et la charge récente contre la charge précédente.

### Variables

- `accord` : sans accord, `valeur = null`
- dernier bilan
- historiques : bilans strictement antérieurs
- `chargeRecente`, `chargePrecedente` : si l’une manque, le facteur charge n’est pas appliqué
- `points` part de 50

### Coefficients (version 1 sur `a2958a1e`)

| Facteur | Condition                                    | Points |
| ------- | -------------------------------------------- | ------ |
| Base    | toujours                                     | 50     |
| Fatigue | `fatigue > moyenneHistorique + 0,5`          | −15    |
| Fatigue | sinon si `fatigue ≥ 4`                       | −12    |
| Fatigue | sinon, fatigue présente                      | +8     |
| Sommeil | `sommeilMin + 30 < moyenneHistorique`        | −12    |
| Sommeil | sinon si `sommeilMin ≥ 420`                  | +10    |
| Qualité | `qualiteSommeil ≤ 2`                         | −8     |
| Charge  | récente > précédente × 1,3 et précédente > 0 | −10    |

`valeur = clamp(round(points), 0, 100)`.

La version 5 lue sur la PR nº 39 (`c8cf19c5`) refuse en plus un bilan partiel et ajoute +4 si la qualité est ≥ 4. Sur le jeu identique, qualité = 3, donc 45 est inchangé. La version 6 lue sur `40e88079` conserve les mêmes ajustements principaux pour ce jeu.

### Décomposition pas à pas de 45

1. Accord présent. Dernier bilan : 22 déc., fatigue 3, sommeil 420, qualité 3.
2. Historique fatigue : (2 + 2) / 2 = 2. Historique sommeil : (450 + 440) / 2 = 445.
3. `3 > 2 + 0,5` → −15. Facteur `fatigue-au-dessus-de-la-reference`.
4. Sommeil 420 n’est pas sous la référence de 30 min (`420 + 30 = 450`, `450 < 445` est faux). `420 ≥ 420` → +10. Facteur `sommeil-suffisant`.
5. Qualité 3 : ni ≤ 2 ni, en version 1, de bonus.
6. Charge 525 ≯ 700 × 1,3 = 910. Pas de −10. Même conclusion avec les sommes de RPE 10 et 11.
7. `50 − 15 + 10 = 45`.

### Domaine de validité

Estimation d’ingénierie à partir de bilans déclarés. Pas de fréquence cardiaque, pas de variabilité cardiaque, pas d’avis médical. Un bilan partiel peut encore produire un indice en version 1. Sans historique, la base reste 50. Les seuils +0,5, 30 min, 420 min, qualité ≤ 2 et charge × 1,3 ne sont pas des seuils cliniques publiés.

## 5. Méthode B — indice de fatigue déclarée (valeur 67)

### Finalité observée dans le code

Lire la fatigue déclarée récente contre la moyenne personnelle sur 28 jours. Sommeil, qualité et charge sont exclus (`absents` contient `sommeil` et `qualite-sommeil`).

### Variables

- accord exigé sur la tête `a2958a1e`
- fatigues finies dans [1, 5], dates dans `[aujourdhui − 27 jours, aujourdhui]` (`ecart < 28`)
- au moins 3 bilans valides, sinon `indice = null`

### Formule

- `fatigueRecente` = moyenne des 3 fatigues valides les plus récentes
- `moyenne` = moyenne de toutes les fatigues valides de la fenêtre
- `brut = 100 − ((fatigueRecente − 1) / 4) × 100`
- `ajuste = brut + (moyenne − fatigueRecente) × 10`
- `indice = clamp(round(ajuste), 0, 100)`

### Décomposition pas à pas de 67

1. Fenêtre : fatigues 2, 2, 3. Trois bilans, donc calcul autorisé.
2. `fatigueRecente = (2 + 2 + 3) / 3 = 7/3 ≈ 2,333`
3. `moyenne = 7/3`. L’ajustement personnel `(moyenne − fatigueRecente) × 10` vaut 0.
4. `brut = 100 − ((7/3 − 1) / 4) × 100 = 100 − ((4/3) / 4) × 100 = 100 − (1/3) × 100 = 200/3 ≈ 66,666`
5. `round(66,666) = 67`.

### Domaine de validité

Lecture de fatigue déclarée seulement. Elle ignore sommeil, qualité et charge, donc elle ne peut pas remplacer l’indice composite. Moins de 3 bilans → vide. Confiance `insuffisante` tant qu’il y a moins de 7 bilans. Ce n’est pas un questionnaire Hooper, RESTQ-Sport ou autre instrument publié.

## 6. Même indicateur ou deux concepts

Ce sont **deux concepts**. Ils partagent l’échelle 0-100 et le nom de fiche `recovery-index`, mais pas les entrées, pas la fenêtre, pas la formule, ni la question posée.

- 45 répond : « le dernier bilan, comparé à l’historique, avec sommeil et charge, donne-t-il un instantané favorable ? »
- 67 répond : « la fatigue déclarée récente, ramenée de l’échelle 1-5 vers 0-100, est-elle basse par rapport à la moyenne personnelle ? »

Sur ce jeu, 67 > 45 parce que la conversion d’une fatigue moyenne 2,33 donne environ 67, alors que le composite part de 50, retire 15 pour une fatigue au-dessus de la référence personnelle, et n’ajoute que 10 pour 420 min de sommeil. Ce n’est pas une erreur d’arrondi d’un même calcul.

## 7. Recommandation

**Distinction explicite. Aucune source canonique unique tant que la personne qualifiée n’a pas tranché.**

Motifs :

1. Fusionner les deux nombres ferait croire à un seul construit.
2. Retenir 67 parce qu’il est plus haut avantagerait l’athlète sans justification scientifique.
3. Retenir 45 comme « le » Recovery Index masquerait que le contrat lit une autre grandeur.
4. L’entraînement adaptatif actuel ne lit ni 45 ni 67. Il lit la fatigue brute 1-5, les charges, les jours sans séance et les séances manquées. Sur le jeu identique, fatigue 3 et charges 525 / 700 → `aucune`.
5. Si 45 ou 67 étaient injectés dans `fatigueDeclaree`, le seuil `>= 4` serait toujours vrai et la proposition deviendrait `recuperer`. Les deux indices doivent rester hors de ce moteur.

Implémentation actuelle, derrière tests :

- appellations distinctes : `Indice composite du dernier bilan` et `Indice de fatigue déclarée`
- `lectureCanoniqueRecuperation` rend `valeur: null`, `source: null`, statut `en-attente-validation-personne-qualifiee`
- aucun `Math.max(45, 67)`

Le titre de page « Indice de récupération » n’est pas modifié ici : `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts` appartiennent aux fichiers déjà réservés par la PR nº 39.

## 8. Impact sur l’entraînement adaptatif

| Entrée                                               | Proposition                                                    |
| ---------------------------------------------------- | -------------------------------------------------------------- |
| fatigue déclarée 3, charges 525 / 700, jeu identique | `aucune`                                                       |
| fatigue déclarée 4                                   | `recuperer`                                                    |
| charge récente > 1,3 × précédente                    | `alleger`                                                      |
| 45 ou 67 passés par erreur comme `fatigueDeclaree`   | `recuperer` (effet de bord du seuil 4, pas une lecture voulue) |

Les tests `tests/unit/science-recuperation-d10.test.ts` et `tests/unit/audit-8-moteurs-recuperation-distinction.test.ts` fixent ce comportement. Rien n’est appliqué automatiquement (`appliquee: false`).

## 9. Références publiées vérifiables

Ces textes justifient l’intérêt de suivre fatigue, sommeil, bien-être déclaré et charge. Ils **ne valident pas** les coefficients RUNAX (base 50, −15, +10, facteur 10, fenêtre 28 jours, seuil 1,3).

1. Hooper SL, Mackinnon LT, Howard A, Gordon RD, Bachmann AW. Markers for monitoring overtraining and recovery. _Med Sci Sports Exerc._ 1995;27(1):106-112. PMID 7898325. https://pubmed.ncbi.nlm.nih.gov/7898325/ — des cotes déclarées de sommeil, fatigue, stress et courbatures ont prédit des scores de staleness chez des nageurs ; ce n’est pas la formule RUNAX.
2. Hooper SL, Mackinnon LT. Monitoring overtraining in athletes. Recommendations. _Sports Med._ 1995;20(5):321-327. PMID 8571005. https://pubmed.ncbi.nlm.nih.gov/8571005/ — revue de recommandations de suivi ; pas un algorithme 0-100.
3. Foster C. Monitoring training in athletes with reference to overtraining syndrome. _Med Sci Sports Exerc._ 1998;30(7):1164-1168. PMID 9662690. https://pubmed.ncbi.nlm.nih.gov/9662690/ — charge de séance = RPE × durée. Sert à comprendre la charge Foster 525 / 700 du jeu combiné, pas l’indice 45 ou 67.
4. Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. _Med Sci Sports Exerc._ 2013;45(1):186-205. PMID 23247672. https://pubmed.ncbi.nlm.nih.gov/23247672/ — aucun marqueur unique n’est accepté pour diagnostiquer le surentraînement.
5. Halson SL. Monitoring training load to understand fatigue in athletes. _Sports Med._ 2014;44(Suppl 2):S139-S147. PMID 25200666. https://pubmed.ncbi.nlm.nih.gov/25200666/ — peu de marqueurs ont une preuve forte ; questionnaires et sommeil font partie des outils, sans formule unique.
6. Saw AE, Main LC, Gastin PB. Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures: a systematic review. _Br J Sports Med._ 2016;50(5):281-291. PMID 26423706. https://pubmed.ncbi.nlm.nih.gov/26423706/ — les mesures subjectives suivent souvent mieux la charge que plusieurs mesures objectives ; un score total agrégé peut perdre en sensibilité.
7. Hirshkowitz M et al. National Sleep Foundation’s updated sleep duration recommendations: final report. _Sleep Health._ 2015;1(4):233-243. PMID 29073398. https://pubmed.ncbi.nlm.nih.gov/29073398/ — 7 à 9 h recommandées pour les adultes. Le seuil produit 420 min (= 7 h) s’en rapproche, sans en être une application validée (pas d’âge, pas de qualité de preuve individuelle).
8. Kellmann M, Kallus KW. _The Recovery-Stress Questionnaire for Athletes: User Manual._ Human Kinetics, 2001. ISBN 9780736037761. Notice WorldCat : https://search.worldcat.org/title/Recovery-stress-questionnaire-for-athletes-:-user-manual/oclc/45845460 — instrument publié de stress-récupération, **non implémenté** dans RUNAX.

Référence interne déjà présente, non scientifique : `docs/sports-science-methodology.md`.

## 10. Questions précises à trancher par la personne qualifiée

1. Faut-il conserver deux indicateurs nommés, ou n’en garder qu’un ? Si un seul, lequel, et que devient l’autre lecture ?
2. L’échelle 0-100 est-elle acceptable pour l’un, l’autre, ou aucun des deux ? Faut-il afficher plutôt la fatigue 1-5 brute ?
3. Les coefficients du composite (base 50, −15, −12, +8, −12, +10, −8, −10, et en versions ultérieures +4) peuvent-ils rester des choix d’ingénierie documentés, ou doivent-ils être retirés tant qu’aucune étude locale n’existe ?
4. Le seuil sommeil 420 min doit-il rester, être individualisé, ou être retiré ?
5. La comparaison de charge × 1,3 dans le composite doit-elle rester, sachant que Foster 1998 ne fixe pas ce seuil ?
6. La fenêtre 28 jours, le minimum de 3 bilans et le facteur 10 de l’indice de fatigue déclarée sont-ils acceptables comme lecture interne, ou faut-il un questionnaire publié (Hooper, RESTQ-Sport) ?
7. L’adaptation doit-elle continuer à ignorer les deux indices et ne lire que la fatigue brute ?
8. Sans historique personnel, le composite doit-il rester capable de rendre 50 ± ajustements, ou `null` ?
9. Un bilan partiel (version 1) peut-il encore produire un indice ?
10. Quelles formulations d’interface sont acceptables pour ne pas présenter ces estimations comme un avis médical ou comme une récupération physiologique mesurée ?

Tant que ces réponses ne sont pas consignées, le choix reste **en attente de validation par une personne qualifiée**. Aucune des deux valeurs n’est canonique. 67 n’est pas retenu.

## 11. Preuve logicielle visée

Fichier de tests : `tests/unit/science-recuperation-d10.test.ts`.  
Les résultats bruts des commandes et la CI GitHub sont ceux de la tête de `grok/science-recuperation`, distincts de cette note.
