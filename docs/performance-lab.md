# Laboratoire : comparer, garder, partager

Ce que font `/mon-espace/performance/comparer` et `/mon-espace/performance/rapports`, et ce qu'elles ne font pas. Les règles sont dans
`lib/performance-lab/{comparateur,blocs,rapports}.ts`, les écritures dans `lib/serveur/{lab-comparer,lab-rapports}.ts`.

## Ce qui n'y entre jamais

- **Strava.** Ces sorties sont écartées avant la recherche des doublons : une sortie autorisée n'est jamais remplacée par la leur.
- **La fréquence cardiaque.** L'accord sur les données de santé ne prévoit pas cet usage.
- **Une valeur inventée.** Une mesure absente reste absente : ni zéro, ni estimation. La page dit ce qui manque.

Chaque nombre dit d'où il vient : mesuré par un appareil, déclaré par la personne, ou estimé (la charge).

## Deux sorties

| Ce qui compte                  | Elles se comparent si                                              | D'où vient la limite                                 |
| ------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------- |
| Sport, type de séance, terrain | Ce sont les mêmes                                                  | Choix du site                                        |
| Distance                       | 2 % d'écart au plus                                                | Limite déjà admise par le laboratoire, `analyse.ts`  |
| Dénivelé                       | 10 m d'écart par kilomètre au plus ; sans objet sur piste ou tapis | Choix du site                                        |
| Température                    | 8 °C d'écart au plus ; sans objet sur tapis                        | Choix du site                                        |
| Vent                           | Pas l'une par vent fort et l'autre non ; sans objet sur tapis      | Choix du site                                        |
| Effort ressenti                | Il est noté pour les deux                                          | Sans lui, l'allure seule ne dit pas ce qu'elle coûte |

Une différence trop grande : « Ces deux sorties ne se comparent pas », avec chaque raison. Une information manquante : la page dit laquelle. Dans
les deux cas, elle montre les valeurs notées et **aucun écart**.

Un écart n'est annoncé qu'à partir de 2 % d'allure ou de deux points d'effort. En dessous, l'écran dit que l'écart reste dans ce qu'une même
personne montre d'un jour à l'autre.

| Écart         | Source                                                                                                                                                                                                                                                                  | Ce que l'écran en fait             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Allure, temps | [Hopkins et Hewson, 2001](https://pubmed.ncbi.nlm.nih.gov/11528349/) : de 1,2 à 4,2 % d'une course à l'autre chez les plus rapides, davantage chez les autres. [Laursen et coll., 2007](https://pubmed.ncbi.nlm.nih.gov/17762371/) : 2,0 % sur un 5 km contre la montre | Sous 2 %, aucun écart annoncé      |
| Effort        | Aucune : choix du site                                                                                                                                                                                                                                                  | Sous 2 points, aucun écart annoncé |

Aucune de ces études ne porte sur les membres du site. La page ne parle ni de progrès ni de forme, et rappelle que deux sorties ne font pas une
tendance.

## Deux tests

Même protocole, et même distance ou même durée à 2 % près. Un protocole libre ne se compare jamais : rien ne montre que c'est deux fois la même
chose. Le site ne connaît ni le terrain, ni la météo, ni la forme du jour : il met côte à côte ce qui a été noté, et le dit. Un test que le coach
n'a pas encore validé est signalé.

## Deux périodes

Même nombre de semaines, sans chevauchement. Une période en cours ou vide ne se compare pas : la raison est dite et la colonne des écarts
disparaît. La charge ne se compare que si toutes les séances ont un effort noté. Garder une période, c'est en faire un rapport.

## Rapports

Un rapport fige les chiffres du journal le jour où il est créé. Corriger, ajouter ou supprimer une sortie ensuite ne le change pas. Son contenu n'a
que des nombres, des dates et des codes : ni titre de sortie, ni note, ni ressenti écrit, ni fréquence cardiaque. Il s'imprime, se télécharge en
CSV et se supprime.

**Trois gestes, trois effets.** Supprimer une sortie la retire du journal, pas des chiffres d'un rapport déjà créé, ni chez la personne ni chez le
coach qui le lit. Reprendre un partage ferme la lecture du coach et n'efface rien chez la personne. Supprimer le rapport efface ses chiffres pour
tout le monde. La politique de confidentialité et la page des rapports le disent.

**Partage.** Un rapport se montre au coach du suivi en cours, un à la fois, par un geste. L'écran dit avant ce que le coach lira. La note n'est
jamais envoyée. Le partage se ferme par le geste contraire, la suppression du rapport, la fin du suivi, un blocage, la perte du rôle de coach, la
suppression d'un des deux comptes et la restauration d'une sauvegarde ; le journal des révocations garde chaque retrait. Un nouveau suivi ou un
déblocage ne rouvre rien.

## Parcours d'une course

La page de stratégie lit un fichier GPX **dans le navigateur**. Aucune position ne part : seuls la distance, la montée de chaque tronçon et
101 altitudes, réparties du départ à l'arrivée, sont envoyées et gardées avec la stratégie. Règles dans `lib/performance-lab/parcours.ts`.

- Un seul parcours par fichier. Il faut une altitude sur neuf points sur dix au moins ; sinon la page le dit et ne remplit rien.
- La montée suit la règle du journal : seules les hausses de 3 m ou plus comptent.
- La distance est celle que la personne a écrite, si le fichier la mesure à 2 % près. Sinon, celle du fichier, et la page le dit.
- De deux à six tronçons, qui finissent à un kilomètre entier : la page prend le plus petit nombre qui laisse au plus un dixième de la
  variation de la montée au kilomètre. Chacun se corrige à la main.

## Répétitions d'une course

Sur la page d'une course, une sortie à pied du journal devient une répétition. La personne coche ce qu'elle a essayé (allure, ravitaillement,
matériel, parcours), écrit ce qu'elle a pris et ce qu'elle en retient. Règles dans `lib/performance-lab/repetitions.ts`.

- La page compte les kilomètres courus à moins de 2 % de l'allure visée, sans tenir compte du relief, et le dit.
- Sans temps visé, sans temps par kilomètre, ou si ces temps ne sont pas ceux de la sortie, elle ne compte rien et dit pourquoi.
- Vingt répétitions par course ; une sortie Strava n'est jamais proposée.
- La page d'une stratégie rappelle ce qui a été pris en répétition, à côté de ce qui est prévu.

Après la course, la même page réunit le résultat, l'écart au temps visé, les stratégies (prévu et réalisé) et les répétitions.

## Vue d'ensemble du coach

L'espace coach montre ses athlètes dans un même tableau : alertes à examiner, volume des sept derniers jours et des sept d'avant, charge,
dernière activité, course visée. Chaque ligne suit les règles du journal et de la course visée lus un à un, et ne donne que des totaux : ni
titre, ni note, ni fréquence cardiaque. Une semaine que le suivi ne couvre pas en entier le dit. Les alertes viennent d'abord, puis l'ordre
alphabétique : le site ne classe pas les personnes et ne leur donne ni note ni couleur de risque.

## Deux périodes d'un athlète, pour son coach

Le coach du suivi en cours compare deux périodes de son athlète, avec les mêmes règles que l'athlète. La page ne rend que des sommes, tirées de ce
que le coach peut lire du journal. Une période commencée avant le suivi le dit et n'a pas d'écart, sauf si l'athlète montre tout son journal. Rien
n'est gardé : une copie chez le coach survivrait à la fin du suivi. Pour garder des chiffres, l'athlète fait un rapport et le montre.

## Ce qui reste

- Les limites marquées « choix du site », celles de la lecture d'un parcours et celles d'une répétition n'ont été relues par aucune personne qualifiée en sciences du sport.
- La page ne sait pas si une sortie comprend des pauses : elle compare la durée du journal.
- Température et vent se notent à la main. Aucune météo n'est demandée à un service extérieur.
