# Renouvellement des accords et sélection scientifique

Les deux écarts ont été reproduits sur le candidat `3759cb7ad86cbf2631263b8d1e1a4131d775aad2` avec des comptes fictifs, en JSON
et PostgreSQL. Les deux scénarios de renouvellement attendaient une deuxième entrée confirmée et le témoin en confirmait
une seule. Dans les moteurs et le laboratoire, les mêmes mesures saisies dans l’ordre inverse donnaient 2 700 et
2 400 secondes selon le compte.

## Renouvellement d’un accord

La migration 0039 distingue la cause de fermeture dans le registre des accords. La cause des lignes historiques reste
inconnue. Le remplacement ferme l’ancien identifiant et, lorsque le journal est configuré, y inscrit
`renouvellement-accord` dans la même transaction. Le témoin reçoit un compte et un identifiant d’accord pseudonymisés.
Un rollback ou une nouvelle acceptation de la même version ne produit aucune entrée supplémentaire.

Les bilans restent au propriétaire. Le coach ne retrouve plus les anciens bilans, alertes ou messages de santé. Un
rejeu du journal ferme uniquement l’ancien accord. En reprise, le remplacement et une fermeture sans cause connue
conservent les données en quarantaine. La lecture de l’ancienne base ne prouve un retrait explicite que si la cause est
consignée. Le retrait explicite continue de déclencher les règles de purge en vigueur. Pour une copie PostgreSQL dont
le schéma est antérieur à 0039, migrer la copie en quarantaine avant les commandes de fermeture.

Le témoin des tests est un dossier jetable. Si le témoin configuré est indisponible, l’entrée reste en attente dans
le journal de la base selon le mécanisme existant. SEC-P0-A et SEC-P0-B restent ouverts.

## Sélection de tests scientifiques

Le prédicteur, l’athlète numérique et le laboratoire départagent les tests admissibles par date décroissante puis par
protocole. Lorsque les mesures du groupe de tête se contredisent, aucun test de ce groupe n’est retenu. Un doublon
parfaitement concordant reste utilisable. Le prédicteur peut alors partir d’un effort admissible du journal et indiquer
cette provenance. Sans tel effort, il s’abstient. Les coefficients, seuils et formules restent les mêmes.

## Rejouer les preuves

Les commandes s’exécutent avec Node 22. Pour PostgreSQL, les variables `RUNAX_TEST_DATABASE_URL` et
`RUNAX_SAUVEGARDE_PG_BIN` doivent viser une instance jetable et les outils PostgreSQL 16 correspondants.

Pour voir les trois cas rouges sur chaque stockage, appliquer à un worktree détaché à `3759cb7a` uniquement le diff
des deux fichiers partagés `tests/partages/accord-version-journal.ts` et `tests/partages/sci03-moteurs.ts`. Exécuter les
mêmes commandes sur la branche corrigée pour vérifier les cas verts.

```sh
npm test -- tests/unit/coexistence-charge-reprise.test.ts tests/unit/sci03-moteurs.test.ts -t 'frontière entre renouvellement|mesures contradictoires'
RUNAX_EXIGER_POSTGRES=1 npm run test:postgres -- tests/postgres/coexistence-charge-reprise.test.ts tests/postgres/sci03-moteurs.test.ts -t 'frontière entre renouvellement|mesures contradictoires'
```
