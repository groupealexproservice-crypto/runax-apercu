# Tableau de pilotage consolidé

Section 14 de la directive Phase II. Relevé vérifié le 26 décembre 2026 vers 18 h 15 HNE. Un contrôle n’est réussi que s’il a été exécuté et lu. Un job en file ou en cours n’est pas un succès.

## Réconciliation PR nº 39 × `e2ec3f66`

Branche de travail : `cursor/phase2-scientific-core-moteurs`. Référence opérationnelle lue : `feature/challenges-and-recap` à `e2ec3f66`. La PR nº 22 est conservée. Le score n’est pas renormalisé. La migration `0028` rend `syntheses_hebdo.charge` nullable sans réécrire les zéros historiques. Les quatre drapeaux commerciaux restent à `false`. Aucun moteur n’est déclaré terminé. Voir `docs/operations/reconciliation-pr39.md`.

Branche de ce lot : `cursor/phase2-reconciliation-v2`. Point de départ : `feature/benex-reconciliation` à `6190cc40809c54796b56ace68c22ec04eadc32fc` (PR nº 38). Base de la pull request : `feature/challenges-and-recap` à `e40afc761d842e08488c746cfd5a69bbeefda728`.

## Agents et responsabilités

| Rôle                           | Branche de travail                | Écriture                | Mission de ce cycle                                                                         |
| ------------------------------ | --------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| Cellule centrale d’intégration | `cursor/phase2-reconciliation-v2` | cette branche seulement | intégrer `f32f00c`, garder le verrou Shopify, rejouer les contrôles, documenter l’ordre     |
| Pôle C                         | `cursor/benex-pole-c-infra-ce58`  | lecture ici             | préproduction et commercialisation fermée ; tête `f32f00c87584f6e5555cf26cbd7471127c7ebff5` |
| Pôle E                         | `feature/benex-pole-e-operations` | lecture ici             | mémoire `docs/operations/` ; tête `1040ddee2f47f584fdbf1d7e7a1a136ebc247f15`                |
| Codex M3                       | `codex/benex-coaching-35`         | lecture                 | verrou `9b26b75ecc21f7c2949057bc747fa9b6a0968ba0`                                           |
| Réconciliation précédente      | `feature/benex-reconciliation`    | lecture                 | PR nº 38, tête `6190cc40`                                                                   |

Aucune écriture sur `main`, `gh-pages`, `codex/*`, ni sur la branche d’un autre agent. Aucune modification de `runax.ca`, de Shopify ou de Stripe.

## État des six niveaux

| Niveau           | État au relevé                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Codé             | `f32f00c` intégré dans `2c47cb6254fe9a8368d1465e9cf93f1ef321a343` ; facture fermée, contrôle de sauvegarde, retour arrière à blanc                                 |
| Testé localement | lint, typecheck, format:check, 2031 tests unitaires, verif, build, 549 tests PostgreSQL, Playwright coaching fermé, Playwright compose, sauvegarde et restauration |
| CI GitHub        | pas encore lue sur cette nouvelle tête ; voir le tableau des PR ci-dessous pour les têtes déjà poussées                                                            |
| Intégré          | dans cette branche seulement ; aucune fusion de pull request                                                                                                       |
| Préproduction    | pile compose locale `infra/preproduction/compose.yml` démarrée ; `/api/sante` = `{"etat":"ok"}` ; schéma `0027`                                                    |
| Production       | non ; `runax.ca` n’est pas la plateforme Next.js                                                                                                                   |

## Verrou commercial

Les quatre drapeaux restent à `false` dans `infra/preproduction/compose.yml`. Même avec une configuration Shopify complète :

- `checkoutShopify` répond `{ ouvert: false, url: null, raison: 'activation-interdite' }`
- brouillon de facture : `statut: 'non-emise'`, `numero: null`, `encaisse: false`, `htCents: 3500`

La page `/abonnement` de la pile compose affiche « Aucune facture n’est émise » et « checkout Shopify n’est pas ouvert ». Aucun `/cart/` ni « Continuer vers le checkout Shopify ». Les webhooks Stripe et Shopify répondent 404.

Le merge de `f32f00c` n’a pas repris le lien de panier ni `ouvert: true` de la branche du pôle C. La page conserve `offreCoaching` et le texte `shopifyFerme`.

## Pull requests : SHA réels et dépendances

Relecture GitHub du 26 décembre 2026. `in_recon` signifie ancêtre de `6190cc4`.

| PR  | Branche                                    | Tête                                       | Base déclarée                                                               | Dépend de                       | Dans `6190cc4`                                   | CI lue sur la tête                                                                                                         |
| --- | ------------------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 22  | `feature/grok-super-lab-a`                 | `4b50826aa6c40919b6fec6f9a4d28fa8a4a4b57d` | `feature/challenges-and-recap`                                              | `e40afc7`                       | partiel : `8dfd422` oui ; 8 commits suivants non | `qualite`/`postgres`/`parcours` queued                                                                                     |
| 25  | `feature/benex-pole-e-operations`          | `1040ddee2f47f584fdbf1d7e7a1a136ebc247f15` | `feature/grok-super-lab-a` (`089605c`)                                      | PR 22                           | non                                              | `qualite`/`postgres`/`parcours` queued                                                                                     |
| 26  | `cursor/pole-a-moteurs-science`            | `cc5dd6979db66492897195e48b6967f41feb634e` | `feature/challenges-and-recap`                                              | `e40afc7`                       | non                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 27  | `cursor/pole-d-qualite-securite-perf-d2c6` | `64e756e87f1815d4510973617da0638247a07c86` | `feature/challenges-and-recap`                                              | `e40afc7`                       | oui                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 28  | `cursor/pole-c-infra-mobile-preprod`       | `6a2ae98fe415dade19f4ed71accb6050b38ec0d2` | `feature/challenges-and-recap`                                              | `e40afc7`                       | non ; pas ancêtre de la PR 29                    | `qualite`/`postgres`/`parcours`/`docker-preprod` success                                                                   |
| 29  | `cursor/benex-pole-c-infra-ce58`           | `f32f00c87584f6e5555cf26cbd7471127c7ebff5` | `feature/grok-super-lab-a` (`8dfd422`)                                      | PR 22 jusqu’à `8dfd422`         | jusqu’à `367c269` ; `f32f00c` intégré ici        | `qualite` success ; `docker-preprod` success ; `postgres` in_progress ; `parcours` queued                                  |
| 30  | `feature/benex-revue-moteurs`              | `9d4168668a72ca54f4a829f7720c4cf98773e064` | `cursor/pole-a-moteurs-science`                                             | PR 26                           | non                                              | `qualite` success ; `postgres`/`parcours` in_progress                                                                      |
| 31  | `feature/benex-revue-securite`             | `6c447b27407682a1f66ece24ae2fb2d97eb73d35` | `cursor/pole-d-qualite-securite-perf-d2c6`                                  | PR 27                           | non                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 32  | `codex/benex-coaching-35`                  | `9b26b75ecc21f7c2949057bc747fa9b6a0968ba0` | `cursor/benex-pole-c-infra-ce58` (`ff5cd74`)                                | PR 29 à `ff5cd74`               | oui                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 33  | `codex/benex-parcours-espaces`             | `653e2378b1c2f00455feb7d58d83ac404067be3a` | `feature/grok-super-lab-a` (`8dfd422`)                                      | PR 22 à `8dfd422`               | non                                              | `qualite`/`postgres`/`parcours` queued                                                                                     |
| 34  | `cursor/benex-pole-b-produit-c4ab`         | `89a3b9a1b550ec0aac486c5476ab9c1f79660c72` | `feature/grok-super-lab-a` (`150133d`)                                      | PR 22 jusqu’à `150133d`         | non                                              | `qualite` success ; `postgres` in_progress ; `parcours` queued                                                             |
| 35  | `codex/benex-specifications-scientifiques` | `3bed0316f1984110a9a79f63bace2e43420dd735` | `feature/benex-revue-moteurs` (`bdbe6ea` déclaré ; merge-base lu `3c615cd`) | PR 30                           | non                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 36  | `codex/benex-donnees-absentes`             | `f7bc620ce21948d14d62bc2283c4eabba22a1d95` | `feature/benex-revue-moteurs` (`bdbe6ea`)                                   | PR 30                           | non                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 37  | `feature/benex-tests-integration`          | `5d9c517f2df7ce0f7acbca74db362a106921ee4a` | `feature/grok-super-lab-a` (`d12fa47`)                                      | PR 22 jusqu’à `d12fa47`         | non                                              | `qualite`/`postgres`/`parcours` success                                                                                    |
| 38  | `feature/benex-reconciliation`             | `6190cc40809c54796b56ace68c22ec04eadc32fc` | `feature/challenges-and-recap`                                              | PR 27, PR 29 à `367c269`, PR 32 | oui, tête de départ                              | `qualite` success ; `parcours` success ; `docker-preprod` success ; un job `postgres` success, un autre encore in_progress |

Changements depuis la directive : PR 22 n’est plus à `089605c` mais à `4b50826` ; PR 33 n’est plus à `27f6b0d` mais à `653e237` ; PR 25 n’est plus à `391a44bc` mais à `1040dde`.

## Ordre d’intégration vérifié

Aucune fusion définitive dans ce lot. Ordre proposé, selon les ancêtres Git réels :

1. Base déjà fusionnée : `feature/challenges-and-recap` à `e40afc7` (PR nº 24).
2. PR nº 27 à `64e756e` — déjà dans la réconciliation.
3. PR nº 22 jusqu’à `8dfd422` — déjà dans la réconciliation. Les 8 commits suivants (`150133d` … `4b50826`) restent hors de cette tête.
4. PR nº 29 jusqu’à `367c269` — déjà dans la réconciliation. `f32f00c` est intégré dans ce lot, sans le checkout ouvert.
5. PR nº 32 à `9b26b75` — déjà dans la réconciliation ; verrou Shopify conservé.
6. PR nº 38 à `6190cc4` — tête de départ de cette branche.
7. Ce lot : `f32f00c` + mémoire `docs/operations/` issue de la PR nº 25, actualisée ici.
8. Ensuite seulement, et après CI complète : le reste de la PR nº 22 (`4b50826`), puis PR nº 34 et nº 37 qui en dépendent.
9. PR nº 31 après la PR nº 27.
10. PR nº 26, puis PR nº 30, puis PR nº 35 et nº 36. Ces travaux restent hors de cette réconciliation commerciale.
11. PR nº 33 après `8dfd422`, une fois les parcours relus.
12. PR nº 28 : pile parallèle à la PR nº 29, pas un ancêtre. À comparer avant toute fusion, sans double pile.
13. PR nº 25 : documentation ; déjà reprise ici pour la section 14. Ne pas fusionner la PR nº 25 telle quelle vers `feature/grok-super-lab-a` depuis ce lot.

## Contrôles locaux de cette tête

Commandes exécutées sur `2c47cb6` avant le commit documentaire.

| Commande                                       | Résultat brut                                                                      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run lint`                                 | `eslint .` ; code 0                                                                |
| `npm run typecheck`                            | `tsc --noEmit` ; code 0                                                            |
| `npm run format:check`                         | `All matched files use Prettier code style!` ; code 0                              |
| `npm test`                                     | `Test Files  155 passed (155)` ; `Tests  2031 passed (2031)` ; code 0              |
| `npm run verif`                                | `Vérifications de marque : OK.` ; `Prix : 35 $ CA HT conforme.` ; code 0           |
| `npm run build`                                | `Compiled successfully` ; code 0                                                   |
| `npm run test:postgres`                        | `Test Files  32 passed (32)` ; `Tests  549 passed (549)` ; code 0                  |
| Playwright `coaching-commercial-ferme.spec.ts` | `2 passed (4.2s)` bureau et mobile ; code 0                                        |
| Playwright `preprod-compose.spec.ts`           | `1 passed (2.3s)` ; code 0                                                         |
| `npm run preprod:verifier`                     | `Préproduction : fichiers présents, paiements fermés, runax.ca hors cible.`        |
| Compose                                        | migrations `0027` ; santé `{"etat":"ok"}` ; quatre drapeaux `false` ; webhooks 404 |
| Sauvegarde / restauration                      | 67 tables, 31 lignes, identiques au manifeste ; restauration `0027`                |
| `preprod:retour`                               | rappel à blanc, aucun déploiement                                                  |

La CI GitHub de `cursor/phase2-reconciliation-v2` n’existait pas encore au moment de ces exécutions locales.

## Anomalies restantes

- Score de performance : une donnée absente peut encore améliorer le score. Hors de ce lot (priorité 3).
- `lib/intelligence/charge-interne.ts` et `lib/domain/pilotage.ts` : charges manquantes encore traitées trop bas. Réservé à Codex (PR nº 36) sauf nouvelle répartition.
- Huit commits de la PR nº 22 après `8dfd422` non intégrés ici.
- PR nº 26, 28, 30, 31, 33, 34, 35, 36, 37 non intégrées ici.
- Restauration : `limitation_tentatives` n’est pas journalisée ; le risque de remise à zéro des limitations après restauration reste à traiter.
- Production : `runax.ca` hors de cette plateforme ; paiements interdits.

## Décisions techniques

- Intégrer `f32f00c` par merge, puis résoudre `app/abonnement/page.tsx` en gardant le verrou de `9b26b75`.
- Ne pas reprendre `shopify.ouvert` ni l’URL `/cart/` de la PR nº 29.
- Reprendre `docs/operations/` depuis la PR nº 25, puis écrire ce tableau avec les SHA relus.
- Ne pas fusionner les pull requests. La PR de ce lot vise `feature/challenges-and-recap`.

## Prochaines actions

1. Lire la CI GitHub de cette pull request jusqu’à conclusion.
2. Intégrer ensuite le reste de la PR nº 22 si la direction le demande.
3. Corriger la comparabilité du score avec la direction scientifique.
4. Relire les parcours athlète, entraîneur, laboratoire, intelligence, administration et coaching.
5. Traiter le risque de réinitialisation de `limitation_tentatives` après restauration.
