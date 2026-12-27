# État Phase II — audit des huit moteurs

Relevé : 27 décembre 2026. Branche : `cursor/phase2-audit-8-moteurs-841a`. Base : `feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`. Aucune fusion. Aucun des huit moteurs n’est déclaré scientifiquement validé.

## SHA testés

| Réf                                       | SHA exact                                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Base opérationnelle                       | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`                                                                       |
| PR nº 39, commit migration `0028` demandé | `7a3d4272c05e73665ea1ff209b299435238ec041` (`CORE : prouver l’intégrité 0028 et refuser un schéma incomplet`)    |
| PR nº 39, dernière tête combinée          | `c8cf19c517ae05f21623db3653404b59e2b07fba` (`CORE : consigner le fichier de test ajouté à l’audit de périmètre`) |
| PR nº 43, distinction récupération        | `8890ddc38ab69e14247bb7d35455a861d313a189`                                                                       |
| PR nº 41                                  | `e39ad929d31bd2baf45d772c0d5362c6f4dc3cf7`                                                                       |
| Branche temporaire combinée               | `cursor/validation-combinee-pr39-pr43`                                                                           |

La PR nº 39 a bien poussé le commit de validation migration `0028` : `7a3d4272`. Après ce commit, deux commits documentaires ont suivi (`0aeeb373`, `c8cf19c5`). La combinaison a utilisé la dernière tête disponible `c8cf19c5`, qui contient `7a3d4272`. Un dernier passage combiné restera requis si les têtes définitives des PR nº 41 ou nº 39 bougent encore.

La branche combinée n’a pas de pull request. `feature/challenges-and-recap`, `main` et `gh-pages` ne sont pas modifiés.

## Verdict

Aucun moteur n’est terminé. Les tests informatiques réussis ne valident pas une méthode scientifique.

Les lectures 45 et 67 ne sont pas le même indicateur. 45 est l’indice composite du dernier bilan (`recovery-index.ts`). 67 est l’indice de fatigue déclarée (`recuperation.ts`). Aucune source canonique unique n’est choisie. 67 n’est pas retenu parce qu’il serait plus favorable.

## Deux lectures de récupération

|               | Indice composite du dernier bilan                     | Indice de fatigue déclarée                                                 |
| ------------- | ----------------------------------------------------- | -------------------------------------------------------------------------- |
| Fichier       | `lib/intelligence/recovery-index.ts`                  | `lib/intelligence/recuperation.ts`                                         |
| Entrées       | dernier bilan, historique, sommeil, qualité, charge   | fatigues 1-5 sur 28 jours, au moins 3 bilans                               |
| Formule       | base 50, puis −15 / −12 / +8, −12 / +10, −8 / +4, −10 | `100 − ((fatigueRecente − 1) / 4) × 100 + (moyenne − fatigueRecente) × 10` |
| Jeu identique | 45                                                    | 67                                                                         |
| Adaptation    | non lue                                               | non lue                                                                    |

Sans accord, les deux lectures rendent `null`. L’assemblage du contrat force alors `fatigueDeclaree` à `null`. Sur le jeu identique, l’adaptation reste `aucune` : fatigue 3, charge 525 / 700.

Le titre de page reste « Indice de récupération » pour l’indice composite seulement. `app/mon-espace/intelligence/page.tsx` et `lib/i18n/textes/intelligence.ts` appartiennent aux 23 fichiers de la PR nº 39 ; ils ne sont pas modifiés ici. Le contrat expose `appellation: 'Indice de fatigue déclarée'`.

## Jeu identique

Jour `2026-12-26`. Huit sorties :

- 10 déc., 8 000 m, 2 400 s, RPE 4, saisie
- 14 déc., 16 000 m, 4 800 s, RPE 5, fichier
- 18 déc., 10 000 m, 3 000 s, RPE 6, direct
- 20 déc., 10 000 m, doublon, saisie
- 22 déc., 12 000 m, 3 600 s, RPE 5, connecteur
- 23 déc., 5 000 m, marche, saisie
- 24 déc., 21 000 m, Strava
- 25 déc., 9 000 m, 2 700 s, RPE 5, saisie

Lectures brutes sur la branche combinée `e2ec3f66` + PR nº 43 `8890ddc3` + PR nº 39 `c8cf19c5` :

```
courses dédoublonnées hors Strava et hors marche : 5 séances, 55 000 m
charge Foster récente : 525, état complete
30 min × RPE 5 : 150
durée absente : null
score affiché / fiche / intelligence / contrat : 78
récupération page et intelligence avec accord : 45
récupération contrat avec accord : 67, appellation « Indice de fatigue déclarée »
récupération sans accord : null
adaptation page / contrat : aucune
athlète intelligence / Lab / contrat : 5 séances, 55 000 m
hub intelligence / Lab / contrat : 7 séances, Strava exclu
prédiction intelligence / Lab / contrat, même effort 16 000 m / 4 800 s : 2917 s
signaux : historique-court
```

Les origines saisie, fichier, direct et connecteur restent dans le hub. Seule la sortie Strava est écartée des calculs.

## Contrôles de la combinaison

Branche `cursor/validation-combinee-pr39-pr43` = `e2ec3f66` + PR nº 43 `8890ddc3` + PR nº 39 `c8cf19c5`, plus la résolution des deux conflits.

Conflits rencontrés : `lib/performance-lab/athlete-numerique.ts`, `docs/operations/handover-log.md`. Résolution conservée : exclusion Strava, refus d’une distance non finie ou négative, les deux passations.

| Commande                | Résultat lu                                                          |
| ----------------------- | -------------------------------------------------------------------- |
| `npm run lint`          | code 0                                                               |
| `npm run typecheck`     | code 0                                                               |
| `npm run format:check`  | `All matched files use Prettier code style!`                         |
| `npm run verif`         | `Vérifications de marque : OK.` Prix 35 $ CA HT conforme.            |
| `npm test`              | 168 fichiers, 2138 tests réussis                                     |
| `npm run test:postgres` | 33 fichiers, 556 tests réussis                                       |
| `npm run build`         | `Compiled successfully`, 103 pages                                   |
| migrations locales      | `schema_migrations.version=0028` ; `syntheses_hebdo.charge` nullable |

## Contrôles de la PR nº 43 seule

Contrôles locaux après distinction des deux lectures, tête `8890ddc3` :

| Commande                | Résultat lu                                               |
| ----------------------- | --------------------------------------------------------- |
| `npm run lint`          | code 0                                                    |
| `npm run typecheck`     | code 0                                                    |
| `npm run format:check`  | `All matched files use Prettier code style!`              |
| `npm run verif`         | `Vérifications de marque : OK.` Prix 35 $ CA HT conforme. |
| `npm test`              | 159 fichiers, 2063 tests réussis                          |
| `npm run test:postgres` | 32 fichiers, 549 tests réussis                            |
| `npm run build`         | `Compiled successfully`, 103 pages                        |

CI GitHub de `8890ddc3` au relevé : `qualite` succès, `docker-preprod` succès. `postgres` et `parcours` encore en cours. Un contrôle en cours n’est pas un succès.

## Ordre d’intégration recommandé

Aucune fusion n’est faite ici. Ordre confirmé, selon les dépendances lues :

1. PR nº 41 d’abord, après rebase sur `e2ec3f66`. Elle est `dirty` : sa base déclarée est encore `f204dcc`. Ses fichiers ne recoupent pas les moteurs.
2. PR nº 39 ensuite. Tête `c8cf19c5`, qui contient la preuve d’intégrité `0028` de `7a3d4272`. Elle porte le contrat scientifique, Foster, le score non renormalisé et la migration `0028`.
3. PR nº 43 en dernier. Elle s’appuie sur le contrat de la PR nº 39. Conflits attendus : `athlete-numerique.ts` et `handover-log.md`.
4. Validation globale en préproduction, après les trois intégrations.

## Risques résiduels

- Aucun moteur n’est scientifiquement validé.
- Deux lectures de récupération restent distinctes ; le titre de page n’est pas encore renommé.
- PR nº 41 non rebasée.
- Un dernier passage combiné sera requis si les têtes définitives des PR nº 41 ou nº 39 changent.
- CI `postgres` et `parcours` non terminées sur la tête `8890ddc3` au relevé.
- Habitudes, contraintes, montres et physiologie restent absentes.

## Verrous

Quatre drapeaux commerciaux à `false`. Checkout `activation-interdite`. Prix 35 $ CA HT. Strava hors IA, partages et classements. Aucune dépense. Aucune fusion.
