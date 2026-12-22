# Plan de fusion : réunir les deux versions, puis `main`

_Mise à jour : 22 décembre 2026. **Aucune fusion n'est faite par cette branche** : elle demande l'accord écrit de RUNAX.
Ce document dit où en sont les deux versions, ce qu'il faut décider, comment les réunir et comment revenir en arrière.
Il remplace la proposition du 13 décembre, écrite quand `main` contenait encore l'ancienne application._

## 1. État constaté

Mesures du 22 décembre 2026, 16 h 34 UTC, sur le commit `8a7b9b9` de la branche :

| Élément                                 | Constat                                                                                                                                                                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                                  | `f0ab6e4` (19 décembre, 2 h 09 UTC ; 18 décembre, 21 h 09 à Montréal), « BENEX ATHLETIC : marque publique et huit espaces », demande n° 12, fusion écrasée. Branche par défaut du dépôt, qui est public                                        |
| Point commun réel                       | `d6151ba` (15 décembre) : `main` reprend cette branche telle qu'elle était ce jour-là, et change 143 fichiers                                                                                                                                  |
| Branche `claude/runax-audit-dev-8k40nr` | 14 commits après `d6151ba`, 185 fichiers changés : absents de `main` et des demandes ouvertes                                                                                                                                                  |
| Demandes ouvertes au-dessus de `main`   | Six, empilées l'une sur l'autre : n° 13, 14, 16, 17, 18 et 19. La dernière, n° 19 (`ee1c0dc`), contient les cinq autres : 246 fichiers changés par rapport à `main`                                                                            |
| Intégration continue                    | Verte sur cette branche, sur `main` et sur les demandes ouvertes, sauf le job `qualite` de la n° 16, vert à nouveau à partir de la n° 17                                                                                                       |
| Fusion simulée, sans rien écrire        | Avec `main` : 30 fichiers en conflit. Avec la n° 19 : 52. Mesuré depuis le point commun réel (section 4) ; depuis celui que Git déduit seul, 219 fichiers avec `main`, parce que la fusion écrasée a effacé le lien entre les deux historiques |
| Archive de l'ancienne application       | Étiquette `archive-avant-refonte` (`36cf38f`, `main` avant le 19 décembre) ; branche `archive-avant-refonte-application` (`36ebab7`)                                                                                                           |

## 2. Ce que chaque version a de plus

| Seulement ici (RUNAX)                                                                                                                                               | Seulement dans `main` ou les demandes ouvertes (BENEX ATHLETIC)                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Anglais de la rubrique Santé, de la communauté, de l'import, du générateur de plan et de tout Mon espace (parties 7 à 16)                                           | Nom public dans `lib/ecosysteme/marque.ts`, pages `/espaces` (`main`)                                                   |
| Correction du générateur : une sortie longue choisie le lundi était ignorée (`4e40d95`)                                                                             | Second facteur facultatif à la connexion (n° 13)                                                                        |
| Dates et heures de Montréal, au lieu du jour UTC (`1e0176a`)                                                                                                        | Paiement Stripe, coupé tant que les clés manquent (n° 14)                                                               |
| Langue du texte lu gardée avec chaque accord (migration `0009_langue_consentements.sql`, `0ff4f69`)                                                                 | Abonnement, messages et suivi entre athlète et coach (n° 16), accueil et pilotage (n° 17)                               |
| Outil de migration : date de fermeture des anciens signalements (`e55021a`)                                                                                         | Tracés GPS et bilans de récupération (n° 18), sortie suivie par le GPS du téléphone, clubs, défis et événements (n° 19) |
| Espacement, titres, zones et écrans étroits, contrôlés à chaque parcours (`8a7b9b9`, `6332452` et le commit suivant) ; bandeau de témoins dès la lecture de la page | Migrations `0009_second_facteur.sql` à `0017_social.sql`                                                                |

Mettre en ligne l'une sans l'autre ferait perdre l'une de ces deux colonnes. Celle de droite est décrite d'après le
texte des demandes de fusion et la liste de leurs fichiers : ce code n'a pas été relu ici.

## 3. Ce que RUNAX doit décider

1. **Le nom à mettre en ligne** : RUNAX ou BENEX ATHLETIC. La décision du 13 décembre gardait RUNAX ; celle du 18
   décembre, citée dans `docs/architecture-benex.md` de `main`, la remplace. Cette branche suit la première tant que la
   seconde ne lui est pas confirmée. Dans les deux cas, le nom des variables (`RUNAX_…`) ne change pas.
2. **Ce qui entre dans la version mise en ligne** : toutes les demandes ouvertes, ou seulement une partie. Plusieurs
   changent ce que la plateforme recueille : paiement (n° 14), messages entre athlète et coach (n° 16), fichiers GPS lus
   par le serveur, qui n'en garde qu'un dessin sans coordonnées, et bilans de fatigue et de sommeil (n° 18), sortie
   suivie par le GPS du téléphone (n° 19). Ici, un fichier GPS est lu dans le navigateur et n'est jamais envoyé, et
   c'est ce que disent la politique et les brouillons juridiques. Ces choix entrent dans l'EFVP et la relecture du
   juriste (`docs/mise-en-ligne.md`, points 2.1 et 2.2).
3. **Une seule branche de travail** à partir de là. Tant que deux outils avancent en parallèle, chaque jour ajoute des
   conflits.

## 4. Méthode proposée

La réunion se fait sur cette branche, jamais directement dans `main`, et sans réécrire aucun historique.

1. **Partir du point commun réel**. Git ne le voit pas (fusion écrasée) ; il se donne à la main :
   `git merge-tree --write-tree --merge-base=d6151ba <version choisie> HEAD` calcule la fusion et la liste des conflits
   sans toucher aux fichiers. L'arbre obtenu, conflits résolus, devient un commit de fusion à deux parents.
2. **Appliquer le nom retenu** : garder `lib/ecosysteme/marque.ts` comme seul endroit où il est écrit, avec la valeur
   choisie.
3. **Renuméroter la migration de cette branche** : `0009_langue_consentements.sql` devient la dernière (`0018_…` avec la
   n° 19). Aucune base hébergée n'a jamais reçu celle d'ici ; celles de l'autre version ont pu être appliquées à une
   base d'aperçu.
4. **Repasser tous les contrôles** : tests unitaires, PostgreSQL, contrôle de démarrage, parcours dans les deux
   stockages, répétition de migration et exercice de restauration, puisque le schéma change.
5. **Ouvrir une demande de fusion vers `main`**, après l'accord écrit, et la fusionner avec « Create a merge commit ».
   Pas de fusion écrasée : c'est elle qui a rendu cette réunion plus longue, et `docs/passation.md` comme
   `docs/decisions.md` citent les commits par leur empreinte.

## 5. À vérifier avant la fusion dans `main`

1. **Hébergeurs reliés au dépôt** : aucun ne doit déployer `main` automatiquement, sinon la fusion vaut mise en
   production. Ce réglage n'est pas visible depuis le dépôt.
2. **Aperçu hébergé de l'autre version** : la n° 19 contient `cursor-app.json` (base PostgreSQL) et lance les migrations
   de cette base à la fin de `npm run build`. N'y créer aucun vrai compte et n'y importer aucune vraie sortie avant
   l'EFVP. Si des données réelles y sont déjà, le dire avant toute fusion.
3. **GitHub Pages** : l'aperçu du 12 décembre reste publié depuis `gh-pages` (`8b8e227`). `main` ne contient plus le
   fichier qui le reconstruisait : rien ne le met à jour ni ne l'efface. Le garder ou le retirer dans les réglages du
   dépôt est un choix séparé.
4. **Rien n'a bougé** : `main` et la n° 19 sont toujours aux commits de la section 1 ; sinon, refaire la simulation.

## 6. Revenir en arrière

- **Recommandé** : `git revert -m 1 <commit de fusion>` sur `main`, envoyé par une demande de fusion. Un nouveau commit
  remet le contenu d'avant ; l'historique n'est pas réécrit.
- **Base de données** : les migrations ajoutent des tables, des colonnes et des contraintes sans supprimer de données,
  mais aucune ne se défait seule. Après la mise en ligne, prendre une sauvegarde juste avant (`docs/sauvegardes.md`,
  « Avant une migration »).

## 7. Ce que la fusion ne fait pas

Elle ne met rien en production, ne touche ni au DNS, ni au domaine `runax.ca`, ni à la boutique Shopify, et n'active
aucun service. La mise en ligne suit sa propre liste (`docs/mise-en-ligne.md`).
