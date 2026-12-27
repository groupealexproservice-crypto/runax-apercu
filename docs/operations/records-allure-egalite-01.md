# RECORDS-ALLURE-EGALITE-01 — contre-vérification indépendante

Base figée : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Aucun import de la contribution locale ChatGPT annoncée au registre #46, indisponible dans ce contexte. Ne pas fusionner ni déployer.

## Preuve et correction

Le journal de la personne est trié par date décroissante puis date de création décroissante par `versJournal`. Le record d'allure utilisait une comparaison stricte de deux quotients, conservant normalement la première sortie en cas d'égalité. Pourtant 405 / (2000 / 1000) vaut 202,5, tandis que 891 / (4400 / 1000) vaut 202,49999999999997 : l'ancienne sortie est donc choisie, malgré une allure physique identique (produits croisés 1 782 000).

Tests avant correction, sur base exacte : 3 rouges / 1 vert. Échec de l'identité du record en mémoire, échec sur le journal réel JSON et échec d'un appel direct avec distance infinie (pas une saisie utilisateur valide). Après correction : 4/4 verts, 15/15 avec comptage.

Comparer strictement les produits croisés lorsque tous les opérandes et produits sont des entiers sûrs, sans arrondi ni tolérance. Les limites de la saisie (300 000 m et 259 200 s) donnent au maximum 77 760 000 000, inférieur à 2^53. Les connecteurs normalisent aussi mètres et secondes avant validation ; le repli sur la division historique préserve la prise en charge des nombres finis fractionnaires ou très grands hors saisie normalisée, sans prétendre à une exactitude universelle de leurs quotients. Pour ce classement seulement, exclure les valeurs non finies. À égalité, conserver le premier élément, sans changer le tri du journal.

Les vrais écarts (890/4400 et 892/4400), limites, doublons, autres sports, records de distance et de durée, record standard 5 km, isolation d'un autre compte, volume 6400 m et charges 34/74 à RPE 5 sont vérifiés. Le journal privé sert au tableau de bord, à Performance et à la mention de record de la fiche sortie. Le navigateur vérifie précisément la fiche récente, l'ancienne et Performance, sans modifier ces pages.

Le formatage d'allure de la sortie ancienne reste celui de la base figée (3:22 /km) : ALLURE-ARRONDI-01 est une correction indépendante en PR68, non incorporée ici. Aucun changement des données enregistrées, GPX, charge, volume, moteurs, formule de calcul d'allure, autres classements ou candidat.

Validation réelle PostgreSQL et navigateur via CI standard gratuite sur PR brouillon et base diagnostique isolée. Pas de conclusion de réussite avant résultats exacts de cette CI.
