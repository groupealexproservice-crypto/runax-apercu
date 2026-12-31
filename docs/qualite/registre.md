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

## Prochaine mission proposée

Relire `feature/challenges-and-recap` après les intégrations suivantes, puis vérifier si les trois écarts D-05 sont encore absents de la tête d’intégration. S’ils le sont encore, les reprendre sans réécrire les moteurs. Traiter ensuite les deux avis `npm audit` de développement, avec les tests déjà présents.
