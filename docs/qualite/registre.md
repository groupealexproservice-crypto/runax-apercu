# Registre qualité — pôle D

Date du relevé : 31 décembre 2026.  
Branche : `cursor/benex-pole-d-qualite-91a0`.  
Point de départ relu : `feature/grok-super-lab-a` à `4b50826aa6c40919b6fec6f9a4d28fa8a4a4b57d`.  
La branche locale existait déjà, sans commit propre, à `ded0c00ff3594e1d9d6c2e5c20da86247cd4f338`. Elle a été avancée en avance rapide jusqu’à `4b50826`, sans réécrire l’historique.

Aucun secret n’a été écrit. Aucun déploiement, aucun paiement, aucune modification de `runax.ca` ni du thème Shopify. `docs/operations/` n’a pas été créé ici.

La cible de 500 000 $ CA n’est pas acquise. Les revenus vérifiés restent 0 $.

## Reprise du 31 décembre 2026

L’exécution du 26 décembre 2026 a été interrompue pendant les parcours PostgreSQL. Au 31 décembre, le journal local montrait que cette série s’était terminée ensuite : 406 réussis, 2 sautés, code 0, sur `ded0c00`. Ces chiffres portent sur l’ancienne tête. Ils ne sont pas reportés sur `4b50826`.

`docs/operations/` a été lu en lecture seule sur `feature/benex-pole-e-operations`. Les branches et pull requests plus récentes ont été relues pour ne pas refaire un travail déjà livré.

## Travail déjà livré, non réécrit

| Livraison                                              | Tête lue                                                                  | Ce qui est déjà fait                                                                                                              | Conséquence pour ce lot                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| PR nº 24                                               | `e40afc76`                                                                | Second facteur chiffré, délai Stripe, intelligence                                                                                | Déjà repris dans `4b50826`                                     |
| PR nº 27                                               | `64e756e8`, fusionnée dans `feature/challenges-and-recap`                 | Borne du webhook Stripe, `X-Forwarded-For` limité aux adresses IP, `suiteSure` durci, en-têtes supplémentaires, `tests/securite/` | Non réimporté ici : le correctif existe déjà sur l’autre ligne |
| PR nº 22                                               | fusionnée ensuite dans `feature/challenges-and-recap` à `e2ec3f66`        | Intégration de `feature/grok-super-lab-a`                                                                                         | Lecture seule                                                  |
| Branches Codex, Claude et ChatGPT du 27 au 30 décembre | plusieurs têtes `codex/*`, `claude/*`, `chatgpt/*`, `feature/dot-runax-*` | Diagnostics, recettes et correctifs isolés, souvent marqués « ne pas fusionner »                                                  | Non réécrits, non fusionnés                                    |

Sur `4b50826`, trois écarts déjà corrigés par la PR nº 27 restent visibles dans le code :

1. `app/api/stripe/webhook/route.ts` lit encore tout le corps avec `requete.text()`.
2. `lib/serveur/requete.ts` accepte encore tout dernier maillon non vide de 64 caractères au plus dans `X-Forwarded-For`.
3. `suiteSure('/%2f%2fexemple.test')` rend encore `/%2f%2fexemple.test`.

Ces écarts sont notés. Ils ne sont pas recorrigés dans ce lot, parce que la PR nº 27 les a déjà livrés ailleurs.

## Contrôles locaux du 26 décembre 2026, tête `ded0c00`

Environnement : Node 22.24.0, PostgreSQL 16.16 local jetable. Aucune base hébergée.

| Commande                                         | Résultat lu                                                      |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `npm run lint`                                   | code 0                                                           |
| `npm run typecheck`                              | code 0                                                           |
| `npm run format:check`                           | tous les fichiers conformes, code 0                              |
| `npm test`                                       | 134 fichiers, 1960 tests réussis, code 0                         |
| `npm run verif`                                  | marque, prix et fichiers publics conformes, code 0               |
| `npm audit`                                      | 0 vulnérabilité, code 0                                          |
| `npm audit --omit=dev`                           | 0 vulnérabilité, code 0                                          |
| `npm run db:migrer` deux fois, puis `--verifier` | 26 migrations, seconde passe sans effet, code 0                  |
| `npm run test:postgres`                          | 32 fichiers, 546 tests réussis, code 0                           |
| `npm run sauvegarde:exercice -- --sorties 50000` | 66 tables, 50330 lignes, restauration vérifiée en 2,53 s, code 0 |
| `npm run donnees:repetition`                     | deux répétitions, même empreinte, code 0                         |
| `npm run build`                                  | 99 pages, code 0                                                 |
| `npm run verif:demarrage` sans base réelle       | 18 cas sur 18, code 0                                            |
| `npm run verif:demarrage` avec PostgreSQL        | 20 cas sur 20, code 0                                            |
| `npm run e2e` stockage JSON                      | 390 réussis, 18 sautés, code 0                                   |
| `npm run e2e` stockage PostgreSQL                | 406 réussis, 2 sautés, code 0                                    |

Un premier `verif:demarrage` a échoué parce que `RUNAX_EXIGER_POSTGRES=1` était resté dans l’environnement sans `RUNAX_VERIF_DATABASE_URL`. Ce n’était pas un défaut du produit. La commande a été relancée sans cette variable, puis avec la base réelle.

Les 18 parcours JSON sautés sont ceux réservés à PostgreSQL. Les 2 parcours PostgreSQL sautés sont le fil anglais vide, réservé au fichier JSON.

## Contrôles locaux du 31 décembre 2026, tête `4b50826`

| Commande                                         | Résultat lu                                                      |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `npm run lint`                                   | code 0                                                           |
| `npm run typecheck`                              | code 0                                                           |
| `npm run format:check`                           | tous les fichiers conformes, code 0                              |
| `npm test`                                       | 140 fichiers, 1989 tests réussis, code 0                         |
| `npm run verif`                                  | 548 fichiers analysés, code 0                                    |
| `npm audit`                                      | 2 vulnérabilités modérées, code 1                                |
| `npm audit --omit=dev`                           | 0 vulnérabilité, code 0                                          |
| `npm run db:migrer` deux fois, puis `--verifier` | 27 migrations, dont `0027_coach_intelligence.sql`, code 0        |
| `npm run test:postgres`                          | 32 fichiers, 549 tests réussis, code 0                           |
| `npm run sauvegarde:exercice -- --sorties 50000` | 67 tables, 50332 lignes, restauration vérifiée en 0,75 s, code 0 |
| `npm run donnees:repetition`                     | deux répétitions, même empreinte, code 0                         |
| `npm run build`                                  | 101 pages, code 0                                                |
| `npm run verif:demarrage` sans base réelle       | 18 cas sur 18, code 0                                            |
| `npm run verif:demarrage` avec PostgreSQL        | 20 cas sur 20, code 0                                            |
| `npm run e2e` stockage JSON                      | 414 lancés, 396 réussis, 18 sautés, code 0                       |
| `npm run e2e` stockage PostgreSQL                | 414 lancés, 412 réussis, 2 sautés, code 0                        |

Les parcours d’accessibilité axe WCAG 2.2 AA sont inclus dans `npm run e2e`. Les quatre tests de `tests/e2e/administration-refus.spec.ts` ont réussi, bureau et mobile, sur JSON et sur PostgreSQL.

`npm audit` signale `minimatch` 11.0.0 à 11.0.24 et `@isaacs/nonrecursive-glob-match`, tous deux dans les dépendances de développement (`@typescript-eslint/typescript-estree` et outils de glob). `npm audit fix` n’a pas été lancé : le fichier de verrouillage n’a pas été modifié dans ce lot.

## Contrôles GitHub lus, non rejoués comme s’ils étaient locaux

| Cible                                       | Contrôle                                            | Résultat lu                 |
| ------------------------------------------- | --------------------------------------------------- | --------------------------- |
| `4b50826`                                   | `qualite`, `postgres`, `parcours`                   | succès, 26 décembre 2026    |
| `4b50826`                                   | Cursor Security Agent, Cursor Approval Agent        | succès                      |
| `64e756e8` (PR nº 27)                       | `qualite`, `postgres`, `parcours`                   | succès                      |
| `64e756e8`                                  | Cursor Security Agent, Cursor Approval Agent        | `neutral`, démarrage refusé |
| `e2ec3f66` (`feature/challenges-and-recap`) | `qualite`, `postgres`, `parcours`, `docker-preprod` | succès, 26-27 décembre 2026 |

La CI GitHub de `4b50826` ne remplace pas les commandes locales ci-dessus. Les deux lectures sont distinctes.

## Anomalies encore ouvertes

| Id   | Anomalie                                                 | Bloque la production                                | Preuve                                              |
| ---- | -------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| D-01 | `runax.ca` n’est pas cette application                   | oui                                                 | hors de ce lot ; aucune modification faite          |
| D-02 | Huit moteurs encore `termine: false`                     | oui pour l’objectif « moteurs fonctionnels »        | `docs/intelligence-moteurs.md` sur `4b50826`        |
| D-03 | Paiement réel fermé                                      | oui pour l’infrastructure commerciale               | `.env.example`, paiement coupé                      |
| D-04 | Applications natives absentes                            | oui pour « applications mobiles opérationnelles »   | `docs/known-limitations.md`                         |
| D-05 | Écarts de la PR nº 27 encore présents sur `4b50826`      | oui pour une mise en production de cette tête seule | lecture du code, voir plus haut                     |
| D-06 | `npm audit` : 2 avis modérés, développement seulement    | non pour l’exécution de production actuelle         | `npm audit` code 1 ; `--omit=dev` code 0            |
| D-07 | Contrôle manuel clavier, lecteur d’écran, téléphone réel | oui avant ouverture au public                       | `docs/liste-controle-manuelle.md` ; non exécuté ici |
| D-08 | Audit de sécurité externe                                | oui pour une validation indépendante                | non réalisé                                         |

Aucune correction de code n’a été faite dans ce lot : aucun test local n’a échoué sur `4b50826`, et les écarts de sécurité restants sont déjà livrés par la PR nº 27.

## Suite du 31 décembre 2026, 10 h 41 HNE

Tête distante relue : `bae11e1442bdfaca259816f5320d94c7890ad6c0`. Aucun travail local non poussé. Aucune pull request ouverte pour cette branche. GitHub n’a renvoyé aucun check-run sur `bae11e14` ni sur `cursor/benex-pole-d-qualite-91a0` : ce n’est pas un échec, c’est une absence de contrôle, faute de pull request. Le workflow ne se lance sur `push` que pour `claude/**`, `feature/**` et `main`.

### Tête d’intégration relue

`feature/challenges-and-recap` à `e2ec3f66f3c160fb2e5510035e4be5a8608ff7af`.

Les trois écarts de la PR nº 27 n’y sont plus présents :

| Écart             | Lecture sur `e2ec3f66`                                                       |
| ----------------- | ---------------------------------------------------------------------------- |
| Webhook Stripe    | `lireCorpsBorne`, 413 si le corps est trop long                              |
| `X-Forwarded-For` | `adresseDepuisEntete` n’accepte qu’une adresse IPv4 ou IPv6                  |
| `suiteSure`       | le chemin décodé doit rester interne ; `/%2f%2fexemple.test` est donc refusé |

`feature/grok-super-lab-a` à `7a82bd71ad427a9d49a6bf9d93bcb9bf63b85f74` conserve encore les trois écarts, comme cette branche. Les correctifs de la PR nº 27 n’ont pas été réécrits ici.

### Dépendances de développement

`npm audit` signalait encore deux avis modérés : `minimatch` 11.0.12 et `@isaacs/nonrecursive-glob-match` 1.1.0. Mise à jour ciblée par `overrides`, sans `npm audit fix` ni `--force` :

- `minimatch` 11.0.31, seulement sous `@typescript-eslint/typescript-estree` ; `minimatch` 3.1.5 d’ESLint est inchangé ;
- `@isaacs/nonrecursive-glob-match` 1.1.14 ;
- `brace-expansion` 5.1.6, tiré par `minimatch` 11.0.31.

Après installation : `npm audit` code 0, `npm audit --omit=dev` code 0.

### Contrôles locaux de cette suite

| Commande               | Résultat lu                              |
| ---------------------- | ---------------------------------------- |
| `npm run lint`         | code 0                                   |
| `npm run typecheck`    | code 0                                   |
| `npm run format:check` | code 0                                   |
| `npm test`             | 141 fichiers, 1991 tests réussis, code 0 |
| `npm run verif`        | code 0                                   |
| `npm audit`            | 0 vulnérabilité, code 0                  |
| `npm audit --omit=dev` | 0 vulnérabilité, code 0                  |

Deux tests défensifs ont été ajoutés dans `tests/unit/webhook-stripe-ferme.test.ts` : le webhook Stripe répond 404 tant que le paiement est fermé, y compris avec un corps de 70 000 octets. Ils ne réécrivent pas la borne de la PR nº 27.

`npm run test:postgres`, `npm run build` et `npm run e2e` n’ont pas été relancés dans cette suite : le changement porte sur le fichier de verrouillage des outils de développement et sur un test unitaire. Les derniers résultats lus restent ceux du relevé précédent sur `4b50826`.

## Prochaine mission proposée

Relancer `npm run test:postgres` et `npm run e2e` sur cette tête après la mise à jour du fichier de verrouillage, puis contrôler si `feature/grok-super-lab-a` a reçu les correctifs de la PR nº 27. Ne pas les réécrire s’ils sont déjà sur la tête d’intégration.
