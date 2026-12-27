# État Phase II — audit des huit moteurs

Relevé : 27 décembre 2026. Branche : `cursor/phase2-audit-8-moteurs-841a`. Base : `feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`. Aucune fusion. Aucun des huit moteurs n’est déclaré scientifiquement validé.

## SHA testés

| Réf                         | SHA exact                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Base opérationnelle         | `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`                                                                      |
| PR nº 39, dernière tête lue | `78b9c605ad5209fd55d7043effd7a22beb786c26` (`CORE : aligner docker-preprod sur la dernière migration du dépôt`) |
| PR nº 43 avant ce relevé    | `95bd51dde20f022791ca46d07471b9de44178ad1`                                                                      |
| PR nº 41                    | `e39ad929d31bd2baf45d772c0d5362c6f4dc3cf7`                                                                      |
| Branche temporaire combinée | `cursor/validation-combinee-pr39-pr43`, tête locale `0a2a041818108ce8cebbf4957c9b2693e6c69944`                  |

Au moment de l’exécution, aucun commit plus récent que `78b9c605` n’était disponible sur `origin/cursor/phase2-scientific-core-moteurs`. Cette tête contient déjà le correctif `docker-preprod` : le job compare `schema_migrations` à la dernière migration du dépôt, aujourd’hui `0028`.

La branche combinée n’a pas de pull request. Elle n’a pas été poussée. `feature/challenges-and-recap`, `main` et `gh-pages` n’ont pas été modifiés.

## Verdict

Aucun moteur n’est terminé. Les tests informatiques réussis ne valident pas une méthode scientifique.

La matrice détaillée reste dans `docs/science/matrice-validation-8-moteurs.md`. Sur la seule PR nº 43, le score affiché de `e2ec3f66` renormalise encore. Sur la combinaison PR nº 39 + PR nº 43, le score affiché et la fiche contrat rendent tous deux `null` quand une composante manque, et `78` sur le jeu identique complet ci-dessous.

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

Lectures brutes sur la branche combinée :

```
courses dédoublonnées hors Strava et hors marche : 5 séances, 55 000 m
charge Foster récente : 525, état complete
charge Foster précédente : 700
30 min × RPE 5 : 150
durée absente : null
score affiché / fiche / intelligence / contrat : 78
récupération page et intelligence avec accord : 45
récupération contrat avec accord : 67
récupération sans accord : null
athlète intelligence / Lab / contrat : 5 séances, 55 000 m
hub intelligence / Lab / contrat : 7 séances, Strava exclu
prédiction intelligence / Lab / contrat, même effort 16 000 m / 4 800 s : 2917 s
signaux : historique-court
```

Les origines saisie, fichier, direct et connecteur restent dans le hub. Seule la sortie Strava est écartée des calculs. Le journal personnel n’est pas modifié par ces filtres : le test `tests/unit/audit-8-moteurs-journal-strava.test.ts` conserve les cinq origines, dont Strava, dans `journalDe`.

Écart résiduel : l’indice de récupération de la page (`recovery-index.ts`, 45) et celui du contrat (`recuperation.ts`, 67) ne sont pas la même formule.

## Contrôles de la combinaison

Branche locale `cursor/validation-combinee-pr39-pr43` = `e2ec3f66` + PR nº 39 `78b9c605` + PR nº 43 `95bd51dd`, plus la résolution de conflits et l’alignement de la fiche score.

Conflits rencontrés : `lib/performance-lab/athlete-numerique.ts`, `docs/operations/handover-log.md`. Résolution : exclusion Strava de la PR nº 39, refus d’une distance non finie ou négative de la PR nº 43, les deux passations conservées.

| Commande                | Résultat lu                                                  |
| ----------------------- | ------------------------------------------------------------ |
| `npm run lint`          | code 0                                                       |
| `npm run typecheck`     | code 0                                                       |
| `npm run format:check`  | `All matched files use Prettier code style!`                 |
| `npm run verif`         | `Vérifications de marque : OK.` Prix 35 $ CA HT conforme.    |
| `npm test`              | 165 fichiers, 2122 tests réussis                             |
| `npm run test:postgres` | 32 fichiers, 551 tests réussis                               |
| `npm run build`         | `Compiled successfully`, 103 pages                           |
| migrations locales      | `schema_migrations=0028` ; `syntheses_hebdo.charge` nullable |

Les 2122 tests ont été lus après l’alignement de la fiche score. Un premier passage avait 2 échecs : les jeux de score de la PR nº 43 n’avaient pas de durée, et la PR nº 39 refuse alors la charge Foster.

## Contrôles de la PR nº 43 seule

Tête `95bd51dd` : `qualite` succès, `docker-preprod` succès. `postgres` et `parcours` encore en cours au dernier relevé de cette tête. Un contrôle en cours n’est pas un succès.

Contrôles locaux de `95bd51dd` : lint, typecheck, format:check, verif, 158 fichiers / 2057 tests, build. PostgreSQL local : 32 fichiers, 549 tests réussis.

## Ordre d’intégration recommandé

Aucune fusion n’est faite ici. Ordre proposé, selon les dépendances lues :

1. PR nº 41 d’abord, après rebase sur `e2ec3f66`. Elle est `dirty` : sa base déclarée est encore `f204dcc`. Ses fichiers (`playwright.config.ts`, parcours, isolation) ne recoupent pas les moteurs. Les checks `qualite`, `postgres` et `parcours` n’apparaissent pas sur la tête `e39ad929` au relevé ; seuls `docker-preprod` et les agents Cursor sont verts. Elle n’est pas intégrable en l’état.
2. PR nº 39 ensuite. Elle porte le contrat scientifique, Foster, le score non renormalisé et la migration `0028`. Tête `78b9c605`. `qualite` et `docker-preprod` verts ; `postgres` et `parcours` encore en cours au relevé.
3. PR nº 43 en dernier. Elle s’appuie sur le contrat de la PR nº 39. L’intégrer avant la PR nº 39 laisserait le score affiché renormalisé. Conflits attendus : `athlete-numerique.ts` et `handover-log.md`.

## Risques résiduels

- Aucun moteur n’est scientifiquement validé.
- Deux indices de récupération restent distincts.
- PR nº 41 non rebasée, CI plateforme incomplète sur sa tête actuelle.
- CI `postgres` et `parcours` non terminées sur les têtes actuelles des PR nº 39 et nº 43.
- `docker-preprod` n’a pas été rejoué localement : Docker n’est pas disponible dans cet environnement. La migration `0028` a été appliquée sur PostgreSQL local, et le workflow de `78b9c605` lit la dernière migration du dépôt.
- Habitudes, contraintes, montres et physiologie restent absentes.

## Verrous

Quatre drapeaux commerciaux à `false`. Checkout `activation-interdite`. Prix 35 $ CA HT. Strava hors IA, partages et classements. Aucune dépense. Aucune fusion.
