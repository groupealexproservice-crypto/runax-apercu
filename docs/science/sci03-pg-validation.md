# SCI-03 complément PostgreSQL — exigences et preuve attendue

- Base exacte du lot de références, testé en JSON : [662474bc](https://github.com/groupealexproservice-crypto/runax-apercu/commit/662474bceb20d37242fff4b23e8d0213eb36d100), candidat scientifique initial 937bbe30 conservé.
- Attribution [registre #46](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112033088), réservation [#8112039214](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8112039214).
- [Fixtures partagées](../../tests/partages/sci03-charge-fixtures.ts), [suite d'origine conservée](../../tests/unit/sci03-charge-references.test.ts), [nouvelle suite PostgreSQL](../../tests/postgres/sci03-charge-references.test.ts). Aucun changement de méthode, code produit ni schéma.

Les mêmes F01–F12, valeurs attendues, comparabilité, sources, fenêtre Montréal et comptes sont réutilisés. Pour chaque fixture, la suite PG crée un schéma propre migré via l'aide de tests du dépôt, deux comptes fictifs, et utilise les dépôts et services réels `lireContratIntelligenceDe`, `lireContratLabDe` et `lireContratDomaineDe`. Deux exceptions au jeu de lecture JSON sont des différences de domaine **à l'écriture** et non une réécriture de la formule :

| Cas | Écriture PG attendue d'après le schéma              | Restitution attendue après transaction | Observation à vérifier                           |
| --- | --------------------------------------------------- | -------------------------------------- | ------------------------------------------------ |
| F01 | Acceptation                                         | 520 complète, 2/0                      | Parité trois lectures                            |
| F02 | Acceptation                                         | 520 partielle, 2/1, non comparable     | RPE null autorisé                                |
| F03 | Acceptation                                         | null indisponible, 0/1                 | Aucun zéro fabriqué                              |
| F04 | Aucune séance                                       | null vide, 0/0                         | Aucun zéro fabriqué                              |
| F05 | Acceptation                                         | 0 complète, 1/0                        | Zéro issu d'un arrondi numérique                 |
| F06 | Refus exact `23502`, colonne `duree_s`              | 150 complète, 1/0                      | Ligne absente; aucune charge inconnue inventée   |
| F07 | Refus exact `23514`, contrainte `sorties_rpe_check` | 150 complète, 1/0                      | Ligne absente; aucune charge inconnue inventée   |
| F08 | Acceptation                                         | 520 complète, 2/0                      | Une identité doublon calculée                    |
| F09 | Acceptation                                         | 520 complète, 2/0                      | Strava exclu, pas d'interférence                 |
| F10 | Acceptation                                         | 150 complète, 1/0                      | Fenêtre (19,26] décembre local Montréal          |
| F11 | Acceptation                                         | null vide, 0/0                         | Strava seul exclu                                |
| F12 | Acceptation attendue en `double precision`          | 150 partielle, 1/1                     | NaN lu comme non-fini; abstention, ligne intacte |

Dans F06/F07 la première séance valide et le témoin sont persistés séparément avant le rejet de la seconde séance; chaque erreur DB est assertée précisément, la transaction est annulée, aucun changement des lignes déjà stockées. Dans le noyau/JSON les mêmes valeurs invalides sont des grandeurs inconnues rattachées à une séance retenue; en PG la ligne refusée n'existe pas, ce qui justifie le total comparable 150 sur **une seule séance réellement enregistrée**, et non une affirmation que la séance invalide valait zéro ou que l'activité réelle est exhaustive. F12 représente une entrée interne hors contrat de saisie; PostgreSQL utilise `double precision` et la suite exige que NaN soit restitué comme NaN, puis qu'aucun calcul de charge ne le prenne pour une valeur connue. Si le moteur ou le schéma réel diffère de cette attente, le test est contradictoire et doit être analysé sans masquer le résultat. Les assertions vérifient les deux journaux avant/après les lectures.

Commandes de recette :

```sh
npm test -- tests/unit/sci03-charge-references.test.ts
npm test
npm run typecheck
npm run test:postgres -- tests/postgres/sci03-charge-references.test.ts
```

Contrôles locaux Vitest 5.1.2 : suite d’origine 37/37 inchangée, régression 2 225/2 225 (177 fichiers), TypeScript, ESLint des fichiers de tests et Prettier des quatre fichiers verts.

Instance PG locale absente : le test ciblé sans `RUNAX_TEST_DATABASE_URL` a **collecté et sauté 12/12 cas**. Aucun succès PG revendiqué. Le workflow standard d'une PR diagnostic en brouillon utilisera son propre service PostgreSQL de test avec `RUNAX_EXIGER_POSTGRES=1`; attendre ses logs avant conclusion. Le candidat de production, les autres branches et les PR diagnostiques existantes restent intacts. Aucun coût, fusion, déploiement, activation, modification des automatisations ou données réelles.
