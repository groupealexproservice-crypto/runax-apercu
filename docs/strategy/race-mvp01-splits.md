# RACE-MVP-01 — passages d'un objectif déclaré (prototype arithmétique)

**État : prototype pur à contre-vérifier, non intégré.** [Registre #46, attribution 8112996508](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112996508). Base de référence `937bbe30a32aa706906d29ee9a587b0e81dba5be`, arbre `86457442bdcdbef8af22593f1aa10cd64c1547f0`. Branche indépendante `codex/race-mvp01-splits`. Aucun écran, route, lecture de compte, profil sportif, GPS, métrique santé, requête réseau, stockage, export réel ni intégration. Toutes les entrées utilisées sont des fixtures synthétiques, aucune performance réelle.

## Périmètre et réutilisation de l'existant

- [Catalogue et labels de distances](../../lib/domain/riegel.ts) : le prototype réutilise seulement `DISTANCES_CALCUL` et `libelleDistance` (5 km, 10 km, semi-marathon, marathon), jamais `predireRiegel`.
- [Temps et allures](../../lib/domain/temps.ts) : réutilisation de `allureDepuisTemps`, qui calcule secondes/km à partir d'une distance en km. Le helper historique `passages` reste intact. Il arrondit les distances à deux décimales de km, alors que le nouveau contrat exige la fraction finale exacte en mètres et une somme des durées entières exactement égale au but.
- [Race Lab historique](../../lib/performance-lab/race.ts) : `passagesObjectif` est déjà disponible pour l'allure constante et marque sa sortie comme estimation. Le prototype ne la remplace pas et ne change ni son étiquette ni aucun moteur. Le [test nouveau](../../tests/unit/race-mvp01-splits.test.ts) compare les cumuls réguliers sur quatre distances aux anciens calculs ; il exige un type de résultat distinct.
- La formule [Riegel](../../lib/domain/riegel.ts) estime un chrono cible à partir d'un effort de référence et d'hypothèses. Ici **l'utilisateur choisit lui-même la durée totale**. Aucun effort historique, potentiel de performance, fatigue, dénivelé, météo, nutrition, allure conseillée ou validité physiologique n'intervient. Une progression n'est pas une prescription : c'est un scénario mathématique choisi par la personne.

## Contrat proposé

Point d'entrée neuf : [`calculerPassagesObjectif(entreeBrute, langue)`](../../lib/race-strategy/objectifs.ts). Entrée : un objet de données contractuel, sans champ inconnu, ni objet hérité ni accesseur ; prochaine interface devra fournir des données JSON bornées, pas d'objet exécutable/proxy. Les paramètres invalides ne sont jamais convertis silencieusement ou répercutés dans un message d'erreur.

| Champ         | Unité et règle                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `distanceId`  | Un identifiant du catalogue fermé : `5km`, `10km`, `semi`, `marathon`. Distances exactes 5 000, 10 000, 21 097,5 et 42 195 m. |
| `objectifS`   | Secondes **entières**, 1 à 259 200 (72 h). Le prototype n'invente pas le chrono.                                              |
| `pasM`        | Entier 100–5 000 m, optionnel (1 000 m par défaut). Aucun pas nul ou infinitésimal, au plus 422 segments pour le marathon.    |
| `profil`      | `regulier` par défaut ; `progressif` seulement si choisi explicitement.                                                       |
| `decalagePct` | Entier de −20 à +20, exigé pour `progressif`. Pour `regulier`, doit être absent ou zéro.                                      |

Les bornes sont **techniques**, et n’établissent pas la plausibilité d'un objectif ou d'une variation. Un objectif de 1 s sur 5 km avec un seul segment peut être mathématiquement accepté : cela ne suggère pas qu'il est humainement réalisable. Pas de recommandation individuelle ni restriction sportive prétendument validée.

Sortie `statut: 'calcule'` : `nature: 'objectif-declaratif'`, paramètres validés, allure moyenne arithmétique en s/km, liste des segments avec rang, distance du segment et cumul en mètres, durée et cumul en secondes entières, allure calculée pour **la durée arrondie** du segment en s/km et marqueur de fraction finale. Libellés FR/EN (distance, profil, unités et avertissement explicite). La langue ne change pas les nombres. Pas de champ compte, score ou prédiction.

Sortie `statut: 'invalide'` : raison stable `entree/distance/duree/pas/profil/decalage/arrondi`, message et avertissement localisés ; pas de segments ni d'allure, pas de résultat partiel. NaN, infinis, durées/segments hors limites, chaînes numériques, mauvais profil/variation sont rejetés par validation. Si l'arrondi de deux cumuls donne le même entier, refuser toute la répartition (`arrondi`) plutôt que d'inventer une durée positive ou changer le but déclaré.

## Arithmétique, unités, arrondis

Écrire (x=d/D) pour la fraction de la distance totale parcourue, avec (0≤x≤1), (T) pour l'objectif entier en secondes et (p) pour le décalage choisi divisé par 100.

- Régulier : (C(x)=T x).
- Progressif : (C(x)=T[x+p x(1-x)]). Départ théorique à (1+p) fois l'allure moyenne en secondes/km, arrivée à (1-p). Un (p) positif répartit davantage de temps au début et moins à la fin ; un (p) négatif fait l'inverse ; zéro équivaut au régulier. L'écart des extrémités représente (2p) fois l'allure moyenne, pas une preuve que ce rythme est souhaitable pour un athlète. La dérivée (T[1+p(1-2x)]) reste strictement positive pour les bornes techniques de (p).

Le code représente la distance exacte en unités entières de **demi-mètre**, et calcule le cumul par une fraction entière BigInt. Pour position (u), distance totale (v) en demi-mètres, décalage entier (P) en %, le numérateur est (T[100uv+P u(v-u)]), le dénominateur (100v²) ; aucune approximation flottante dans l'attribution des temps. Arrondir le **cumul** à la seconde entière la plus proche (demi-seconde positive au supérieur), puis différencier deux cumuls. La somme des segments télescope vers (C(1)=T) ; chaque durée arrondie doit être strictement positive. Les objets de sortie ne contiennent aucun BigInt (JSON sérialisable). La fonction d'allure réutilisée effectue ensuite une division finie ; ne pas confondre ces allures basées sur des secondes arrondies avec la densité théorique de la courbe.

## Exemples fictifs (recette attendue et vérifiée)

| Objectif déclaré                              | Découpage et résultat exact                                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 10 km, 2 400 s, régulier                      | 10 segments de 1 000 m, 240 s chacun, 2 400 s au total.                                                         |
| 5 km, 1 600 s, pas 2 000 m                    | 2 000/2 000/1 000 m ; 640/640/320 s, total 1 600 s.                                                             |
| Semi, 5 400 s, pas 1 000 m                    | 22 segments ; dernier 97,5 m en 25 s ; cumul exact 21 097,5 m / 5 400 s.                                        |
| Marathon, 10 800 s, pas 1 000 m               | 43 segments ; dernier 195 m en 50 s ; cumul exact 42 195 m / 10 800 s.                                          |
| 5 km, 1 001 s, pas 2 500 m                    | Cumuls 501 et 1 001 s ; durées 501 et 500 s (la demi-seconde ne se répète pas).                                 |
| 10 km, 2 400 s, pas 2 500 m, progressif +10 % | Durées 645/615/585/555 s ; mi-course 1 260 s, total 2 400 s. Pour −10 %, durées inversées et mi-course 1 140 s. |
| 5 km, 49 s, pas 100 m                         | Refus `arrondi` : 50 segments ne peuvent pas recevoir chacun une seconde entière positive.                      |

## Reproductibilité et tests

```sh
node_modules/.bin/vitest run tests/unit/race-mvp01-splits.test.ts tests/unit/temps-allures-riegel.test.ts tests/unit/performance-lab.test.ts
# environnement de test isolé, sans URL de base ni clés externes
npm test
node_modules/.bin/tsc --noEmit --incremental false
node_modules/.bin/eslint lib/race-strategy/objectifs.ts tests/unit/race-mvp01-splits.test.ts
npm run verif
```

73 tests spécifiques, 94/94 ciblés incluant les 21 tests historiques. Régression locale complète : 2 261/2 261 tests, 177 fichiers. TypeScript complet, ESLint des nouveaux fichiers TS, Prettier et contrôle de marque verts. La recette couvre les valeurs explicites, catalogue et unités, fractions et arrondis, monotonie stricte, sommes, invariance et JSON, FR/EN, absence de mutation et de conversion implicite, refus bornés et champs non autorisés. Les 360 combinaisons déterministes combinent 4 distances × 5 pas × 3 durées × 6 profils/variations et parcourent tous leurs segments. Aucun test de compte réel, UI, PG, HTTP, Playwright ni build requis pour ce module non raccordé ; aucune CI supplémentaire déclenchée.

## Conditions à examiner avant tout raccord séparé

1. Confirmer avec ChatGPT la distinction produit/science entre scénario objectif et estimation, choix explicite de variation et garde d'abstention ; aucun modèle physiologique validé ici.
2. Réserver un parcours d'aperçu privé, saisir volontairement distance/durée (validation syntaxique stricte des temps saisis) et pas ; afficher unités, nature hypothétique, variation et avertissement avant calcul. L'absence de consentement à une lecture de compte n'est pas une invitation à utiliser automatiquement le journal : **aucune lecture de compte n'est nécessaire**.
3. Valider l'entrée et sa taille au point d'entrée, éviter de parser un texte arbitraire ou d'exécuter des objets fournis, limiter le nombre de segments selon les bornes ; transmettre uniquement ces paramètres. Renvoyer erreur accessible et explicite sans résultat partiel. Localiser les libellés; prévoir tableau accessible, mobile et clavier, détails visibles de fraction finale en mètres.
4. Toute persistance, export/partage, import d'un objectif existant ou personnalisation ultérieure exige une mission distincte, autorisation/protection de données, une politique de conservation et des tests réels de contrôle des accès. Les restrictions NO-GO production/activation restent entièrement applicables.
