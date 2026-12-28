# Zones d'entraînement et tests de terrain : méthodes retenues

**État au 28 décembre 2026.** Les trois méthodes sont appliquées sur `/mon-espace/zones` :

- méthode C, seuils de laboratoire : `lib/performance-lab/seuils.ts`, saisie décrite dans
  [mesures-laboratoire-decision.md](mesures-laboratoire-decision.md) ;
- méthodes A et B, tests de terrain : `lib/performance-lab/zones-terrain.ts`, essais gardés dans `lab_tests`.

Aucun moteur ne lit ces zones. Un test de 30 minutes **validé par un coach** peut servir à l'estimation de course, comme les autres
tests ; un essai de vitesse critique, non (voir « Ce que les moteurs en font »).

**Deux preuves différentes, à ne jamais confondre :**

- **test technique réussi** : le code calcule bien la formule écrite ici ;
- **validation scientifique** : une personne qualifiée (physiologie de l'exercice, entraînement) a relu la méthode, son domaine
  et son texte d'écran. **Aucune n'a encore été obtenue.**

**Comment les sources ont été lues.** Par la recherche web, les 27 et 28 décembre 2026 : notices, résumés et extraits. **Aucun texte
intégral n'a été lu** : l'accès direct aux sites des éditeurs, à PubMed et à PubMed Central est fermé depuis la session de travail.
Un chiffre absent des extraits est marqué « non vérifié » et n'entre pas dans le code.

## Principe : une limite mesurée, avec sa largeur

Une zone n'est pas un pourcentage appliqué à un maximum. Dans l'état actuel des preuves, les pourcentages fixes placent mal une
personne : au premier seuil, la fréquence cardiaque va de 60 à 90 % du maximum selon les personnes, et de 75 à 97 % à l'état stable
maximal du lactate (Iannetta 2020, 100 personnes). Une revue conclut que ces pourcentages ont peu de valeur pour viser un domaine
d'intensité (Jamnick 2020).

Chaque méthode retenue mesure donc **une limite** (une vitesse, ou une fréquence cardiaque) et sa **largeur d'incertitude**. L'écran
montre trois plages : au-dessous, autour de la limite (la mesure ne permet pas de trancher), au-dessus. Il ne découpe pas ce qui
n'a pas été mesuré.

| Ce que la personne apporte                        | Ce que cela donne                | Largeur affichée                                      |
| ------------------------------------------------- | -------------------------------- | ----------------------------------------------------- |
| Test de 30 minutes, seul, à fond                  | Une limite : le seuil            | ± 0,21 m/s                                            |
| Trois essais à fond le même jour                  | Une limite : la vitesse critique | ± 0,14 m/s, ou l'écart des essais s'il est plus grand |
| Vitesses aux deux seuils, mesurées en laboratoire | Deux limites, donc trois zones   | Celle du rapport ; sinon dite inconnue                |
| Une seule course (5 km, 10 km, semi…)             | **Aucune zone**                  | Voir « Pourquoi pas une seule course »                |
| L'âge                                             | **Aucune zone**                  | Une formule d'âge n'est pas une mesure                |

## A. Test de 30 minutes

- **Protocole.** Courir seul 30 minutes à l'allure la plus élevée que l'on peut tenir régulièrement. La vitesse moyenne estime la
  vitesse au seuil : `V = distance ÷ 1800 s`.
- **Référence.** McGehee JC, Tanner CJ, Houmard JA. A comparison of methods for estimating the lactate threshold. _J Strength Cond
  Res_ 2005;19(3):553-558. DOI 10.1519/15444.1, PMID 16095403.
- **Ce que l'étude trouve.** 27 coureurs et triathlètes de compétition ; critère : vitesse à 4,0 mmol/L de lactate. L'estimation ne
  diffère pas du critère ; erreur type **0,21 m/s** pour la vitesse, **8,0 battements par minute** pour la fréquence cardiaque.
- **Domaine de validité.** Personnes entraînées à la course. Selon une source secondaire, le test s'est fait sur tapis incliné à 1 % :
  sur piste ou sur route, l'erreur peut être plus grande. Chez des coureurs débutants : non établi.
- **Non vérifié.** La fenêtre de calcul de la fréquence cardiaque (« 20 dernières minutes » dans des guides d'entraînement) n'a pas été
  retrouvée dans l'étude.

## B. Vitesse critique, trois essais le même jour

- **Protocole.** Trois essais à fond le même jour, du plus long au plus court, avec 30 minutes de récupération au moins entre deux
  essais. Chaque essai dure de 2 à 15 minutes. L'étude de référence emploie 3 600, 2 400 et 1 200 m ; une personne qui dépasserait
  15 minutes sur 3 600 m choisit des distances plus courtes.
- **Formule.** Droite des moindres carrés `D = VC × t + D′` sur les trois essais. `VC` (m/s) est la vitesse critique ; `D′` (m) est la
  réserve au-dessus d'elle. Deux essais donnent une droite, mais aucune estimation d'erreur : il en faut trois.
- **Références.**
  - Galbraith A, Hopker J, Lelliott S, Diddams L, Passfield L. A single-visit field test of critical speed. _Int J Sports Physiol
    Perform_ 2014;9(6):931-935. DOI 10.1123/ijspp.2013-0507. Dix coureurs, tous des hommes. Aucune différence avec le tapis ; erreur
    type **0,14 m/s** (intervalle à 95 % : 0,09 à 0,26) pour VC, 88 m (60 à 169) pour D′.
  - Muniz-Pumares D, Karsten B, Triska C, Glaister M. _J Strength Cond Res_ 2019;33(2). Essais de 2 à 15 minutes, trois au minimum
    recommandés. DOI non vérifié.
  - Lipková L et coll. Revue systématique. _Front Sports Act Living_ 2025. DOI 10.3389/fspor.2025.1520914. Essais de 2 à 15 minutes.
  - Jones AM, Burnley M, Black MI, Poole DC, Vanhatalo A. _Physiol Rep_ 2019;7(10):e14098. La vitesse critique sépare l'effort soutenu,
    où l'équilibre reste possible, de l'effort où la fatigue monte sans se stabiliser. DOI non vérifié.
- **Domaine de validité.** Coureurs entraînés. D′ est trop imprécis pour être montré comme une réserve à dépenser : l'écran ne
  l'affiche qu'en détail, avec son erreur.
  - Écart entre l'essai le plus court et le plus long : 5 minutes environ au moins, repère attribué à Vandewalle et coll. 1997 et à
    Busso et coll. 2010, lu dans deux travaux qui les citent ([core.ac.uk](https://core.ac.uk/download/145637089.pdf),
    [uscholar.univie.ac.at](https://uscholar.univie.ac.at/detail/o:719523.pdf)). Originaux non lus.
- **Refus.** Moins ou plus de trois essais, durée hors de 2 à 15 minutes, distances identiques, vitesse qui ne baisse pas quand la
  distance augmente, moins de 5 minutes entre le plus court et le plus long, ou plage qui sort de 5 à 24 km/h : aucune limite, et
  l'écran dit laquelle de ces raisons. Les bornes de vitesse sont celles de l'estimation de course, pas une norme.
- **`VC` et `D′` sont alors toujours positifs**, sans contrôle à part. Avec v = D ÷ t et des poids proportionnels à t, D′ a le signe de
  −cov(v, t) : il est positif dès que la vitesse baisse quand la durée monte. La pente l'est aussi, puisque distance et durée montent
  ensemble. Un test tire 4 000 séries au hasard pour le vérifier.

## C. Seuils mesurés en laboratoire

- **Entrée.** Les vitesses au premier et au second seuil, lues sur le rapport d'un laboratoire (lactate ou échanges gazeux), avec la
  date du test. Rien n'est estimé.
- **Trois zones** : au-dessous du premier seuil, entre les deux, au-dessus du second. Seiler KS, Kjerland GØ. _Scand J Med Sci Sports_
  2006;16(1):49-56, PMID 16430681. Skieurs de fond juniors bien entraînés.
- **Fiabilité.** Coefficient de variation inférieur à 3,1 % d'un test à l'autre chez 22 hommes entraînés à la course. Cerezuela-Espejo V et
  coll. _Front Physiol_ 2018;9:1320. DOI 10.3389/fphys.2018.01320. L'erreur propre au laboratoire de la personne reste inconnue.
- **Refus.** Second seuil inférieur ou égal au premier.

## Fréquence cardiaque

C'est une **donnée de santé** : jamais sans accord exprès, effacée au retrait. L'accord « santé » actuel couvre seulement l'affichage de
la fréquence cardiaque des fichiers importés ; il dit qu'elle ne sert « à aucune autre fin ». Il ne permet donc pas des zones.

- **Limites mesurées** : fréquence aux seuils de laboratoire, ou fréquence moyenne du test de 30 minutes (± 8 battements, McGehee 2005).
- **Classes d'intensité à partir d'une fréquence maximale mesurée** (ACSM) : très légère sous 57 %, légère de 57 à 63 %, modérée de 64 à
  76 %, élevée de 77 à 95 %, proche du maximum dès 96 %. Garber CE et coll. _Med Sci Sports Exerc_ 2011;43(7):1334-1359. DOI
  10.1249/MSS.0b013e318213fefb. Adultes en bonne santé apparente. Bornes relues dans un tableau reproduit par une revue Cochrane,
  original non lu. Ces classes ne situent **pas** les seuils d'une personne (Iannetta 2020, ci-dessus) : l'écran doit le dire.
- La fréquence maximale mesurée en laboratoire peut être plus basse qu'à l'entraînement ou en course (_J Sports Sci Med_ 2008;7(4):455-460).
- **Jamais** de fréquence maximale tirée d'une formule d'âge.

## Pourquoi pas une seule course

La même étude (McGehee 2005) a essayé la table VDOT, qui part d'une seule performance : erreur type **0,41 m/s**, deux fois celle du
test de 30 minutes. Vers 4 min/km, cela fait environ 25 s/km de chaque côté : la plage couvrirait presque toutes les allures. Une étude
plus récente trouve l'allure de seuil de VDOT utilisable, mais sa VO₂max sous-estimée, sur 20 coureurs (Scudamore EM, Barry VW, Coons JM.
_J Strength Cond Res_ 2018;32(4):1137-1143, DOI 10.1519/JSC.0000000000001942). Les pourcentages du livre de Daniels (Human Kinetics)
changent selon l'édition et n'ont pas pu être vérifiés chez l'éditeur. **Décision : une course seule ne donne pas de zone ; l'écran
propose le test de 30 minutes.**

## Quand une zone est dite « ancienne »

**42 jours** après la mesure. C'est une **règle interne**, appuyée sur des repères publiés, pas un seuil validé :

- le désentraînement commence en moins de quatre semaines sans stimulus suffisant (Mujika I, Padilla S. _Sports Med_ 2000, partie I,
  PMID 10966148) ;
- la fréquence maximale peut changer de 3 à 7 % avec l'entraînement ou son arrêt ; un suivi à chaque bloc de 3 à 6 semaines est proposé
  (Zavorsky GS. _Sports Med_ 2000;29(1):13-26, PMID 10688280) ;
- à l'inverse, chez des coureurs réguliers, la vitesse critique varie peu en un an, de 4,90 à 4,99 m/s (Galbraith A et coll. _Int J
  Sports Physiol Perform_ 2014, DOI 10.1123/ijspp.2013-0508).

Passé ce délai, la zone reste visible avec sa date et la mention « ancienne ». Elle n'est ni corrigée ni prolongée par un calcul.

## Conditions du test et quand s'abstenir

**Règles internes de prudence, à faire relire par une personne professionnelle de la santé.** Elles reprennent l'avertissement de coaching
déjà en vigueur. Aucune source n'a encore été vérifiée pour cette liste.

- **Avant** : s'échauffer tranquillement, finir par quelques accélérations ; parcours plat et mesuré, temps doux, peu de vent ; pas de séance
  dure la veille ; noter la météo et le sol.
- **Ne pas faire le test** : douleur, blessure, malaise, fièvre ou maladie ; grossesse ; forte chaleur ; reprise après un arrêt ; effort
  intense déconseillé par une personne professionnelle de la santé ; aucune habitude des efforts intenses. En cas de doute, demander un avis d'abord.
- **Arrêter tout de suite** : douleur à la poitrine, essoufflement anormal, vertige, douleur vive. Demander de l'aide.
- Un test est un effort maximal. Il n'est jamais nécessaire pour s'entraîner : pour courir facilement, pouvoir parler reste le repère le
  plus simple (Persinger R et coll. 2004, PMID 15354048).

## Ce que les moteurs en font

- **Les zones** : rien. Ni score, ni estimation, ni plan ne les lit.
- **Le test de 30 minutes** : une fois validé par le coach d'un suivi, il entre dans l'estimation de course comme tout test d'au moins
  1 500 m. C'est un effort maximal, couru reposé.
- **Un essai de vitesse critique** : jamais dans l'estimation de course, même validé. Deux essais sur trois sont courus sur la fatigue
  du précédent, alors que la formule de Riegel compare des efforts reposés. Aucune version de moteur ne monte : ce protocole
  n'existait pas, aucune entrée déjà possible ne donne un autre résultat.

## Lire « une personne sur trois sort de cette plage »

L'écran affiche plus ou moins **une** erreur type. Si les écarts suivent une loi normale, 68 % des personnes tombent dans la plage et
32 % en dehors. C'est une propriété de la loi normale, pas un résultat mesuré par ces études.

## Exemples calculés hors du code

Ils serviront de valeurs attendues aux tests. Calcul refait à part, en fractions exactes, le 28 décembre 2026.

**Test de 30 minutes, 7 200 m.** V = 7 200 ÷ 1 800 = 4,00 m/s, soit 1 000 ÷ 4 = 250 s/km (4:10). Limites : 4,00 − 0,21 = 3,79 m/s, soit
263,85 s/km (4:24) ; 4,00 + 0,21 = 4,21 m/s, soit 237,53 s/km (3:58).

**Vitesse critique, 1 200 m en 243 s, 2 400 m en 529 s, 3 600 m en 814 s.**

- Moyennes : t = 1 586 ÷ 3 = 528,667 s ; D = 2 400 m.
- Pente : VC = 4,20315 m/s, soit 237,92 s/km (3:58). Ordonnée : D′ = 177,94 m.
- Écarts des essais à la droite : + 0,70, − 1,40 et + 0,70 m. Erreur type de la pente : 0,00425 m/s, plus petite que 0,14 : la largeur
  affichée reste ± 0,14 m/s, soit de 230,25 à 246,11 s/km (3:50 à 4:06).

**Essais plus dispersés, 1 200 m en 240 s, 2 400 m en 560 s, 3 000 m en 780 s.** VC = 3,36347 m/s, soit 297,31 s/km (4:57). Erreur type
de la pente : 0,28189 m/s, plus grande que 0,14 : c'est elle qui donne la largeur, de 274,32 à 324,51 s/km (4:34 à 5:25).

## Écarté, et pourquoi

| Idée                                                     | Raison                                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| Zones en pourcentage de la VMA                           | Aucune publication validant ce découpage n'a été trouvée           |
| Zones en pourcentage de la réserve cardiaque             | Bornes discordantes selon les sources                              |
| Échelle en cinq zones Olympiatoppen                      | Bornes discordantes selon les sources                              |
| Effort ressenti par zone (4 ou moins, 4 à 7, 7 ou plus)  | Attribué à Seiler et Kjerland 2006, non retrouvé dans les extraits |
| Coefficients × 1,15 et × 1,08 de `lib/domain/allures.ts` | Aucune source : règle interne, à ne pas présenter comme des zones  |
| Temps limite tiré de D′                                  | Ce serait annoncer un chrono, avec une erreur de 88 m sur D′       |

## Ce qui reste à faire avant de parler de méthode validée

1. Faire relire ce document par une personne qualifiée, avec les textes intégraux.
2. Vérifier les points marqués « non vérifié », puis la liste « quand s'abstenir ».
3. Le code et ses tests existent et reprennent les exemples ci-dessus. C'est un **test technique réussi**, pas une validation
   scientifique.
