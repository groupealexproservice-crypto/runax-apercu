# SCI-01 — Cohérence des signaux d’effort

Référence examinée : `937bbe30a32aa706906d29ee9a587b0e81dba5be`. Données entièrement synthétiques.

## Écart reproduit

Le formulaire du journal (lib/domain/sorties.ts) accepte les entiers de 1 à 10 ou une absence. La charge exige une valeur finie entre 1 et 10 et une durée positive finie. En revanche, les compteurs de signaux ne vérifiaient que le seuil inférieur. Trois notes de 11 sur trois jours déclenchaient deux alertes de pilotage et un signal Intelligence malgré une charge indisponible. Un 8 et deux 11 franchissaient aussi le seuil de deux séances élevées. Il s’agit de robustesse interne. Aucune saisie utilisateur hors bornes n’a été démontrée.

## Correction et limites

La garde de domaine commune conserve les seuils existants (7 pour les jours consécutifs, 8 pour les séances élevées). Une durée absente empêche le calcul de charge. Elle ne supprime pas à elle seule un effort valide. Un RPE nul est rejeté dans cette échelle. Une charge arrondie à zéro reste possible pour une très courte durée synthétique. Aucune réécriture historique ni modification des règles de saisie. Les seuils ne sont pas validés cliniquement par ces tests.

## Reproduction

```sh
npm test -- sci01-rpe intelligence-moteurs score-comparabilite-invariant audit-8-moteurs-correctifs
```

Vitest 5.1.2 sur copie ciblée des modules et configuration du dépôt. Avec le nouveau fichier de tests seul sur la référence initiale, 5 échecs et 9 réussites. Après correction, 14 cas SCI-01 et 52 cas existants réussis. Les tests exercent le domaine, le pilotage et Intelligence. L’appel du serveur Performance Lab est aligné dans le code mais ce parcours serveur reste à exécuter en intégration. Pas de validation PostgreSQL, navigateur ni de suite complète sur ce correctif.

Pour Dot : comparer le compteur Lab à Intelligence sur deux efforts valides à 8 et sur un seul 8 avec un 11 injecté dans une fixture interne. Attendre le signal uniquement dans le premier cas. Aucune fusion automatique.
