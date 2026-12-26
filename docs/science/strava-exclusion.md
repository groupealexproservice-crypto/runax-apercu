# Traitement des activités Strava

Date : 26 décembre 2026.  
Branche : `cursor/phase2-scientific-core-moteurs`.  
Nature : règle d’exclusion. Aucun moteur n’est déclaré terminé. Aucune montre n’est présentée comme connectée.

## 1. Règle

Une sortie d’origine `strava` :

- reste éventuellement visible dans le journal privé de son auteur ;
- n’est **jamais** partagée (`peutPartager`) ;
- n’entre **jamais** dans l’intelligence artificielle (`usageIaAutorise`) ;
- n’entre **jamais** dans un classement, un défi public ou un récap communautaire ;
- n’alimente **aucun** des huit moteurs, ni le Performance Lab côté serveur (`lireMoteursDe`).

Le compteur `stravaExclues` est le seul chiffre transmis aux lectures. Les mesures Strava elles-mêmes ne sont pas recopiées dans le score, la charge, la prédiction, l’athlète numérique ni le hub de calcul.

## 2. Où l’exclusion s’applique

| Surface                                                           | Condition                                                | Effet                                                              |
| ----------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------ |
| Journal privé                                                     | origine `strava`                                         | visible par l’auteur seulement                                     |
| Partage membres                                                   | `peutPartager('strava') === false`                       | refus                                                              |
| Intelligence                                                      | `usageIaAutorise` puis `seancesAutorisees`               | séance ignorée ; `stravaExclues` incrémenté                        |
| Score, récupération, adaptation, prédiction, risque, athlète, hub | mêmes filtres                                            | valeurs inchangées si on ajoute une sortie Strava                  |
| Performance Lab serveur                                           | `lireMoteursDe` retire Strava avant `assemblerMoteurs`   | charge, prédiction, athlète et hub du Lab alignés sur Intelligence |
| Contrat scientifique                                              | `exclureStrava: true`                                    | `sources.stravaExclues` compte les exclusions                      |
| Coach / pilotage                                                  | `visiblesCoach` retire Strava                            | le coach ne voit pas ces sorties                                   |
| Communauté, défis, classements                                    | dépôts JSON et PostgreSQL filtrent `origine <> 'strava'` | aucune contribution publique                                       |

## 3. Ce qui n’est pas une intégration

- L’origine `strava` est prévue pour un futur connecteur. Tant qu’aucune preuve d’import officiel n’existe, aucune montre Strava n’est dite connectée.
- `fichier`, `direct` et `connecteur` sont des origines autorisées, distinctes de Strava.
- Consulter une sortie Strava dans son propre journal n’autorise pas son usage dans un calcul.

## 4. Compteur affiché

La page `/mon-espace/intelligence` affiche : « Sorties Strava exclues de ces calculs : {n} » dès que `instantane.stravaExclues > 0`.  
Le hub Intelligence reçoit désormais les sorties d’origine, donc `hub.stravaExclues` suit le même compteur.

## 5. Preuves

- `tests/unit/sorties.test.ts` : `peutPartager` et `usageIaAutorise` refusent Strava.
- `tests/unit/score-comparabilite-invariant.test.ts` : ajouter une sortie Strava ne change pas le score comparable.
- `tests/unit/convergence-intelligence-lab.test.ts` : le même jeu Strava donne les mêmes charges et volumes canoniques des deux côtés.
- `tests/unit/science-core-serveur.test.ts` : l’athlète Lab persisté ne compte plus la sortie Strava.
