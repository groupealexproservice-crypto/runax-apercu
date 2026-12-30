# Stratégie de course : un temps visé réparti selon la montée

**État : preuve technique. Aucune personne qualifiée en sciences du sport n’a relu cette méthode.**

## Ce que la page fait

`/mon-espace/performance/strategie`, lue par la personne seule. À partir d’un temps qu’elle choisit, d’un terrain et d’un
parcours coupé en deux à six tronçons (fin en kilomètres, montée en mètres), la page rend pour chaque tronçon une allure et
un temps cumulé, chacun avec deux bornes.

Ce qu’elle ne fait pas :

- Elle ne dit pas si ce temps est possible. L’estimation de course est un autre calcul (moteur `course`) ; aucun des deux ne
  lit l’autre.
- Elle n’enregistre rien : la saisie reste dans l’adresse de la page. La distance et le temps sont repris de la course visée
  du laboratoire si elle est à venir, et se changent librement.
  Une fois la session finie, la connexion et l’inscription rouvrent cette adresse avec toute la saisie, sauf le profil.
- Elle ne lit ni le journal, ni Strava. Aucun moteur ne lit ce calcul : aucun numéro de version ne monte.

## Formule

Pour un temps visé `T` en secondes, et pour chaque tronçon une longueur `d` et une montée `m` en mètres :

```
temps du tronçon = T × (d + r × m) ÷ Σ (d + r × m)
allure du tronçon = 1 000 × temps du tronçon ÷ d
```

`r` est le nombre de mètres de plat qui prennent le même temps qu’un mètre monté, au même effort. Une descente compte comme
du plat. L’effort égal du départ à l’arrivée est une hypothèse de calcul, pas un conseil.

| Terrain             | `r` | D’où vient ce rapport                 |
| ------------------- | --- | ------------------------------------- |
| Route               | 3,3 | Essais sur tapis roulant              |
| Route               | 4,4 | Temps d’un relais routier en montagne |
| Sentier de montagne | 8   | Records de course en montagne, hommes |
| Sentier de montagne | 10  | Records de course en montagne, femmes |

Les quatre rapports viennent du même résumé : Scarf, 2007, _Route choice in mountain navigation, Naismith’s rule, and the
equivalence of distance and climb_, DOI 10.1080/02640410600874906. **Seul le résumé a été lu.** Les personnes, les pentes et
la dispersion derrière chaque rapport ne sont donc pas connues ici. L’écran le dit. Une seconde recherche, le 29 décembre 2026,
n’a pas ouvert l’article : le dépôt de l’université de Salford n’est pas joignable depuis l’environnement de travail.

Le calcul est fait avec les deux rapports du terrain. D’un rapport à l’autre, le temps d’un tronçon ne fait que monter ou que
descendre (le signe de sa variation est celui de `m × Σd − d × Σm`) : les deux résultats bornent donc tous les rapports
intermédiaires. Ces bornes disent l’écart entre deux études, **pas une marge d’erreur**. La page ne demande pas le sexe et
donne les deux valeurs.

## Parcours lu dans un fichier GPX

Le fichier est lu par le navigateur (`lib/performance-lab/parcours.ts`). Il n’est ni envoyé, ni gardé, et ses positions non
plus : la page n’envoie que les tronçons et le profil d’altitude, que la personne relit et change avant le calcul.

| Règle                                                                                                              | Nature                             |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Une trace, sinon une route ; un fichier qui en contient plusieurs est refusé                                       | Aucune distance additionnée à tort |
| La montée est celle du journal : une variation d’altitude de moins de 3 m n’est pas comptée                        | Même règle partout                 |
| Moins de neuf points sur dix avec une altitude, ou une altitude qui ne varie jamais : aucun parcours               | Choix du site                      |
| La distance écrite, sinon 5 km, 10 km, le semi ou le marathon, est gardée si le fichier la mesure à 2 % près       | Choix du site                      |
| Les tronçons finissent à des kilomètres entiers de la course : la sortie du jour y donne un temps après l’arrivée  | Choix du site                      |
| De toutes les coupes, celle où la montée par kilomètre varie le moins dans chaque tronçon (somme des carrés)       | Calcul exact, sans hasard          |
| Deux tronçons au moins, six au plus, et pas un de plus que ce qui décrit neuf dixièmes des écarts entre kilomètres | Choix du site                      |
| Le profil garde une altitude à chaque centième du parcours                                                         | Choix du site                      |

La montée d’un fichier et celle qu’annonce l’organisation peuvent différer : les altitudes ne viennent pas des mêmes relevés.

## Recoupements, hors du calcul

- L’équation de course de l’ACSM compte 0,2 par mètre à plat et 0,9 par mètre monté, soit `r` = 4,5 : proche du 4,4 retenu.
- Minetti et coll., 2002, mesurent sur tapis roulant 3,40 J/kg/m à plat et 18,93 J/kg/m à 45 % de pente, soit
  (18,93 − 3,40) ÷ (3,40 × 0,45) ≈ 10 mètres de plat par mètre monté. Sur une pente très raide, le rapport de la route est
  donc trop faible. L’écran le dit : « Plus une montée est raide, moins ces allures sont sûres. »
- La même étude ne mesure rien au-delà de 45 %. La page refuse un tronçon plus raide.
- Elle note aussi qu’en descente, les vitesses de course restent bien en dessous de ce que le coût d’énergie laisserait
  attendre. Aucun gain n’est donc compté en descente.

## Exemple à la main

10 km en 50:00 (3 000 s) sur route : 4 km avec 20 m de montée, 2 km avec 100 m, 4 km sans montée.

| Tronçon | `d + 3,3 m` | Temps     | Allure | `d + 4,4 m` | Temps     | Allure |
| ------- | ----------- | --------- | ------ | ----------- | --------- | ------ |
| 0 à 4   | 4 066       | 1 173,3 s | 4:53   | 4 088       | 1 164,9 s | 4:51   |
| 4 à 6   | 2 330       | 672,4 s   | 5:36   | 2 440       | 695,3 s   | 5:48   |
| 6 à 10  | 4 000       | 1 154,3 s | 4:49   | 4 000       | 1 139,8 s | 4:45   |
| Total   | 10 396      | 3 000 s   |        | 10 528      | 3 000 s   |        |

La page affiche donc 4:51 à 4:53, puis 5:36 à 5:48, puis 4:45 à 4:49. En montagne, avec 8 puis 10 : 4:41 à 4:45, 6:23 à 6:42,
4:28 à 4:34. Ces valeurs ont été calculées hors du code, en fractions exactes.

## Quand la page ne calcule rien

| Cas                             | Nature de la règle                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| Montée absente ou illisible     | Absent n’est pas zéro : la page demande d’écrire 0                                   |
| Terrain non choisi              | Le rapport passe du simple au triple selon le terrain                                |
| Un seul tronçon                 | Il n’y a rien à répartir                                                             |
| Fin de tronçon hors du parcours | Saisie incohérente                                                                   |
| Pente moyenne de plus de 45 %   | Limite de l’étude de laboratoire citée                                               |
| Plus de 24 km/h de moyenne      | Garde technique, la même que pour l’estimation de course : « 50 » se lit 50 secondes |

## Limites

- Les rapports de montagne viennent de records. Ils peuvent ne pas convenir à une personne qui court moins vite.
- La descente, la chaleur, le vent, l’altitude, le sol et la fatigue ne sont pas comptés.
- La montée est celle que la personne écrit, ou celle de son fichier : une carte et une montre peuvent en donner deux valeurs
  différentes.

## À faire confirmer par une personne qualifiée

1. Les quatre rapports, après lecture de l’article entier, et le choix de deux terrains.
2. La règle « une descente compte comme du plat ».
3. L’effort égal comme hypothèse pour une longue course.

## Preuves techniques

- `tests/unit/strategie-course.test.ts` : exemple ci-dessus, temps total exact, pente égale partout, tronçon coupé en deux,
  chaque refus.
- `tests/unit/parcours-course.test.ts` : coupes comparées à toutes les coupes possibles, montée égale à celle du journal sur
  quarante reliefs, distance officielle, chaque refus.
- `tests/partages/performance-lab-serveur.ts`, sur les deux stockages : la course visée se lit par la personne seule.
- `tests/e2e/strategie.spec.ts` : ordinateur et téléphone, français et anglais, accessibilité.

## Sources consultées

- [Résumé de Scarf, 2007](https://informahealthcare.com/doi/abs/10.1080/02640410600874906)
- [Résumé de Minetti et coll., 2002](https://cir.nii.ac.jp/crid/1361699994136421632) et
  [notice de l’université de Milan](https://air.unimi.it/handle/2434/14705)
- [Équations de l’ACSM, document de cours](https://www.depts.ttu.edu/ksm/_documents/grad/acsm_comps/6c-23-2013_HFI_Metabolic_Calculations.pdf)
