# État Phase II — audit des huit moteurs

Relevé : 27 décembre 2026. Branche : `cursor/phase2-audit-8-moteurs-841a`. Base : `feature/challenges-and-recap` à `e2ec3f66`. Mission 3 seulement. Aucune fusion.

## Verdict

Aucun des huit moteurs n’est terminé. La matrice détaillée est dans `docs/science/matrice-validation-8-moteurs.md`.

La page intelligence et le contrat des huit fiches restent deux chemins. Le score **affiché** renormalise encore (`performance-score.ts`, sonde : 62 alors que la progression est `null`). La fiche contrat refuse désormais cette renormalisation.

## Correctifs faits hors des 23 fichiers de la PR nº 39

- Hub du contrat : Strava exclu.
- Score contrat : composante absente → score `null`.
- Récupération contrat : accord exigé ; fatigue hors 1-5 ignorée.
- Athlète numérique : marche et Strava écartés si sport ou origine sont connus.
- Signaux : charge non finie non comparée ; allure seulement si le calcul rend `true`.
- Tests : `tests/unit/audit-8-moteurs-correctifs.test.ts`.

## Non modifié, volontairement

Les 23 fichiers de réconciliation de la PR nº 39, y compris les tests en conflit. Les anomalies restantes y sont spécifiées dans la matrice, avec fichier et ligne. `hub.ts` n’a pas été changé : le test en conflit exige encore de compter Strava. La PR nº 39 corrige déjà ce hub sur sa branche.

Charge persistée : `synthese.charge ?? 0` dans `lib/serveur/pilotage.ts` ligne 86. Migration nullable réservée à la Mission 2. Aucune donnée historique touchée.

## Contrôles locaux

| Commande               | Résultat lu                                               |
| ---------------------- | --------------------------------------------------------- |
| `npm run lint`         | code 0                                                    |
| `npm run typecheck`    | code 0                                                    |
| `npm run format:check` | `All matched files use Prettier code style!`              |
| `npm run verif`        | `Vérifications de marque : OK.` Prix 35 $ CA HT conforme. |
| `npm test`             | 157 fichiers, 2051 tests réussis                          |
| `npm run build`        | `Compiled successfully`, 103 pages                        |

## Verrous

Quatre drapeaux commerciaux à `false`. Checkout `activation-interdite`. Strava hors IA. Aucune fusion. `main`, `gh-pages`, `codex/*` et `runax.ca` non modifiés.

## Suite

Présenter la pull request vers `feature/challenges-and-recap` pour autorisation. Ne pas fusionner. La Mission 2 reste propriétaire de la réconciliation scientifique des 23 fichiers.
