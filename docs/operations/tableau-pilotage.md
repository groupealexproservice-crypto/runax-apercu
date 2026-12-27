# Tableau de pilotage consolidé

Section 14 de la directive Phase II. Relevé vérifié le 26 décembre 2026 vers 19 h 57 HNE. Un contrôle n’est réussi que s’il a été exécuté et lu. Un job en file ou en cours n’est pas un succès.

## Réconciliation PR nº 39 × `e2ec3f66`

Branche de travail : `cursor/phase2-scientific-core-moteurs`. Référence opérationnelle lue : `feature/challenges-and-recap` à `e2ec3f66`. La PR nº 22 est conservée. Le score n’est pas renormalisé. La migration `0028` rend `syntheses_hebdo.charge` nullable sans réécrire les zéros historiques. Les quatre drapeaux commerciaux restent à `false`. Aucun moteur n’est déclaré terminé. Voir `docs/operations/reconciliation-pr39.md`.

Branche de ce lot : `cursor/phase2-reconciliation-v2`. Point de départ : `feature/benex-reconciliation` à `6190cc40809c54796b56ace68c22ec04eadc32fc` (PR nº 38). Base de la pull request : `feature/challenges-and-recap` à `e40afc761d842e08488c746cfd5a69bbeefda728`.
Branche de ce lot : `cursor/phase2-integration-lot3`. Point de départ : `feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af` (fusion de la PR nº 22). Base de la pull request : `feature/challenges-and-recap`.

## Agents et responsabilités

| Rôle                           | Branche de travail                 | Écriture                | Mission de ce cycle                                                                                        |
| ------------------------------ | ---------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| Cellule centrale d’intégration | `cursor/phase2-integration-lot3`   | cette branche seulement | rejouer les contrôles post-fusion de la PR nº 22, intégrer nº 34, nº 37 et nº 31, garder le verrou Shopify |
| Pôle B                         | `cursor/benex-pole-b-produit-c4ab` | lecture ici             | laboratoire saisissable ; tête `89a3b9a1b550ec0aac486c5476ab9c1f79660c72`                                  |
| Tests d’intégration            | `feature/benex-tests-integration`  | lecture ici             | indice de récupération ; tête `5d9c517f2df7ce0f7acbca74db362a106921ee4a`                                   |
| Revue sécurité                 | `feature/benex-revue-securite`     | lecture ici             | refus des faux IPv6 ; tête `6c447b27407682a1f66ece24ae2fb2d97eb73d35`                                      |
| Parcours et sécurité Phase II  | `cursor/phase2-parcours-securite`  | lecture ici             | PR nº 41, tête `e39ad929d31bd2baf45d772c0d5362c6f4dc3cf7` ; branche non touchée                            |

Aucune écriture sur `main`, `gh-pages`, `codex/*`, `feature/challenges-and-recap`, ni sur la branche d’un autre agent. Aucune modification de `runax.ca`, de Shopify ou de Stripe.

## État des six niveaux

| Niveau           | État au relevé                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Codé             | PR nº 34, nº 37 et nº 31 intégrées par merge dans cette branche ; verrou Shopify conservé                                                     |
| Testé localement | lint, typecheck, format:check, 2051 tests unitaires, verif, build, 551 tests PostgreSQL, Playwright 402 réussis et 18 ignorés                 |
| CI GitHub        | tête `e2ec3f66` au vert ; tête `da9fd34c` de la PR nº 42 : `qualite`, `postgres`, `parcours` et `docker-preprod` succès, lus vers 19 h 57 HNE |
| Intégré          | dans cette branche seulement ; aucune fusion de pull request de ce lot                                                                        |
| Préproduction    | non relancée dans ce lot                                                                                                                      |
| Production       | non ; `runax.ca` n’est pas la plateforme Next.js                                                                                              |

## Verrou commercial

`lib/domain/checkout-shopify.ts` garde le type `ouvert: false` et, lorsque les réglages préparatoires sont complets, `{ ouvert: false, url: null, raison: 'activation-interdite' }`. Aucun lien `/cart/` dans `app/` ni `lib/`. Les drapeaux `STRIPE_PAYMENTS_ENABLED` et `SHOPIFY_CHECKOUT_ENABLED` restent à `'false'` dans `infra/preproduction/compose.yml`. Les webhooks Stripe et Shopify répondent 404 tant que le paiement et le checkout sont fermés.

Le test `tests/unit/verrou-shopify.test.ts` relit ces invariants. Le parcours `tests/e2e/coaching-commercial-ferme.spec.ts` a réussi sur bureau et sur mobile après l’intégration.

## CI de la tête post-fusion de la PR nº 22

Tête lue : `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`. Fusion de la PR nº 22 à 23 h 55 UTC le 26 décembre 2026.

| Job              | Conclusion | Début UTC            | Fin UTC              |
| ---------------- | ---------- | -------------------- | -------------------- |
| `qualite`        | success    | 2026-12-26T23:55:12Z | 2026-12-26T23:57:34Z |
| `postgres`       | success    | 2026-12-26T23:55:10Z | 2026-12-27T00:10:45Z |
| `parcours`       | success    | 2026-12-26T23:55:46Z | 2026-12-27T00:06:55Z |
| `docker-preprod` | success    | 2026-12-26T23:55:31Z | 2026-12-26T23:58:08Z |

## Contrôles locaux de la tête post-fusion, avant intégration

Commandes exécutées sur `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.

| Commande                | Résultat brut                                                            |
| ----------------------- | ------------------------------------------------------------------------ |
| `npm run lint`          | `eslint .` ; code 0                                                      |
| `npm run typecheck`     | `tsc --noEmit` ; code 0                                                  |
| `npm run format:check`  | `All matched files use Prettier code style!` ; code 0                    |
| `npm test`              | `Test Files  156 passed (156)` ; `Tests  2042 passed (2042)` ; code 0    |
| `npm run verif`         | `Vérifications de marque : OK.` ; `Prix : 35 $ CA HT conforme.` ; code 0 |
| `npm run build`         | `Compiled successfully` ; 103 pages ; code 0                             |
| `npm run test:postgres` | `Test Files  32 passed (32)` ; `Tests  549 passed (549)` ; code 0        |
| `npm run e2e`           | `400 passed` ; `18 skipped` ; code 0                                     |

Aucun échec. Aucune correction n’était requise avant l’intégration.

## Intégrations de ce lot

Ordre suivi : PR nº 34, puis nº 37, puis nº 31. La PR nº 27 (`64e756e87f1815d4510973617da0638247a07c86`) est un ancêtre de `e2ec3f66`.

| PR  | Branche                            | Tête intégrée                              | Merge dans cette branche                   | Conflit |
| --- | ---------------------------------- | ------------------------------------------ | ------------------------------------------ | ------- |
| 34  | `cursor/benex-pole-b-produit-c4ab` | `89a3b9a1b550ec0aac486c5476ab9c1f79660c72` | `38e439e2cf84eae6da18c60a869bdb3d2c74a4fc` | aucun   |
| 37  | `feature/benex-tests-integration`  | `5d9c517f2df7ce0f7acbca74db362a106921ee4a` | `13461415617ebac0be970688153109b7e7f61b3b` | aucun   |
| 31  | `feature/benex-revue-securite`     | `6c447b27407682a1f66ece24ae2fb2d97eb73d35` | `c58896224820cd1306cfddb928639bf95ad5ee52` | aucun   |

`git merge-tree` avait signalé des fichiers touchés des deux côtés pour la PR nº 34. La fusion réelle (`ort`) les a réunis sans marqueur de conflit. Les textes de charge indisponible de la PR nº 22 et l’atelier du laboratoire de la PR nº 34 sont tous deux présents.

La PR nº 37 n’a pas réécrit `lib/intelligence/recovery-index.ts` : le refus d’un bilan sans mesure (`bilan-sans-mesure`) était déjà dans `e2ec3f66`. Le merge a repris `lib/intelligence/moteur.ts` et `tests/unit/intelligence.test.ts`.

## Contrôles locaux après intégration

Commandes exécutées sur `c58896224820cd1306cfddb928639bf95ad5ee52`, après ajout de `tests/unit/verrou-shopify.test.ts`.

| Commande                | Résultat brut                                                            |
| ----------------------- | ------------------------------------------------------------------------ |
| `npm run lint`          | `eslint .` ; code 0                                                      |
| `npm run typecheck`     | `tsc --noEmit` ; code 0                                                  |
| `npm run format:check`  | `All matched files use Prettier code style!` ; code 0                    |
| `npm test`              | `Test Files  158 passed (158)` ; `Tests  2051 passed (2051)` ; code 0    |
| `npm run verif`         | `Vérifications de marque : OK.` ; `Prix : 35 $ CA HT conforme.` ; code 0 |
| `npm run build`         | `Compiled successfully` ; 103 pages ; code 0                             |
| `npm run test:postgres` | `Test Files  32 passed (32)` ; `Tests  551 passed (551)` ; code 0        |
| `npm run e2e`           | `402 passed` ; `18 skipped` ; code 0                                     |

## CI GitHub de la PR nº 42

Tête lue : `da9fd34cf3259fa3a871de1f9d5d84706a7a8779`. PR ouverte, `mergeable: true`, `clean`. Non fusionnée.

| Job                   | Conclusion | Début UTC            | Fin UTC              |
| --------------------- | ---------- | -------------------- | -------------------- |
| `qualite`             | success    | 2026-12-27T00:40:24Z | 2026-12-27T00:42:46Z |
| `postgres`            | success    | 2026-12-27T00:40:30Z | 2026-12-27T00:56:11Z |
| `parcours`            | success    | 2026-12-27T00:40:23Z | 2026-12-27T00:53:36Z |
| `docker-preprod`      | success    | 2026-12-27T00:40:23Z | 2026-12-27T00:43:26Z |
| Cursor Approval Agent | success    | 2026-12-27T00:40:16Z | 2026-12-27T00:43:42Z |
| Cursor Security Agent | success    | 2026-12-27T00:40:15Z | 2026-12-27T00:43:47Z |

## Pull requests reportées

| PR  | Motif du report                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 26  | conflit réel avec `feature/challenges-and-recap` et avec cette tête : `adaptatif.ts`, `moteur.ts`, `performance-score.ts`, `recovery-index.ts`, `intelligence-moteurs.test.ts` |
| 30  | dépend de la PR nº 26                                                                                                                                                          |
| 35  | dépend de la PR nº 30                                                                                                                                                          |
| 36  | dépend de la PR nº 30                                                                                                                                                          |
| 33  | hors de ce lot ; parcours encore à relire                                                                                                                                      |
| 28  | pile parallèle à la PR nº 29 ; conflit `.dockerignore` avec `feature/challenges-and-recap` ; pas de double pile                                                                |
| 25  | documentation déjà reprise ; ne pas fusionner telle quelle                                                                                                                     |
| 41  | autre chantier en cours ; branche `cursor/phase2-parcours-securite` non touchée ; `mergeable: false`, `dirty`                                                                  |
| 29  | `f32f00c` déjà intégré dans la réconciliation précédente ; PR encore ouverte, non fusionnée ici                                                                                |

## Ordre d’intégration vérifié

1. Base : `feature/challenges-and-recap` à `e2ec3f66` (PR nº 40 puis PR nº 22 fusionnées).
2. Ce lot : PR nº 34, puis nº 37, puis nº 31.
3. Ensuite seulement : PR nº 26 après résolution de conflit, puis nº 30, puis nº 35 et nº 36.
4. PR nº 33 après relecture des parcours.
5. PR nº 28 : comparer à la pile déjà intégrée de la PR nº 29, sans double pile.
6. PR nº 41 : hors de ce lot.

## Anomalies restantes

- Score de performance : une donnée absente peut encore améliorer le score. Hors de ce lot.
- `lib/intelligence/charge-interne.ts` et `lib/domain/pilotage.ts` : charges manquantes encore traitées trop bas. Réservé à Codex (PR nº 36) sauf nouvelle répartition.
- PR nº 26 et nº 28 en conflit avec `feature/challenges-and-recap`.
- Restauration : `limitation_tentatives` n’est pas journalisée.
- Production : `runax.ca` hors de cette plateforme ; paiements interdits.
- Valorisation : 125 000 $ et 213 750 $ restent deux estimations distinctes. 500 000 $ reste une cible.

## Décisions techniques

- Partir de `e2ec3f66`, après CI verte de la fusion de la PR nº 22.
- Intégrer par merge, sans réécrire les branches des autres pôles.
- Garder le verrou Shopify ; ajouter `tests/unit/verrou-shopify.test.ts`.
- Ne pas fusionner les pull requests. La PR de ce lot vise `feature/challenges-and-recap`.

## Prochaines actions

1. Laisser la PR nº 42 ouverte, sans la fusionner depuis ce chantier.
2. Traiter ensuite la PR nº 26, puis nº 30, nº 35 et nº 36, seulement après résolution des conflits.
3. Comparer la PR nº 28 à la pile de la PR nº 29 avant toute fusion.
4. Relire les parcours restants, sans toucher la branche de la PR nº 41 tant que ce chantier n’est pas clos.
