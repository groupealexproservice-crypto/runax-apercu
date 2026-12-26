# Diligence technique

Date : 26 décembre 2026. Branche : `feature/grok-super-lab-a`.

## Architecture

Next.js 16.5.1, React 19.3.1, TypeScript, Node >= 22.13. Un compte, huit espaces. Stockage JSON local ou PostgreSQL via `pg`. Migrations `0001` à `0026`. Le journal des sorties est la seule source des séances.

Volume relevé hors dépendances : `app` 13 307 lignes, `lib` 50 108, `components` 12 968, `db` 1 998, `tests` 50 528. Fichiers de test : 133 fichiers unitaires, 33 fichiers PostgreSQL, 27 fichiers de parcours. Ces comptes décrivent le dépôt ; ils ne sont pas une valeur.

## Sécurité et confidentialité

Présents dans le code : sessions, second facteur facultatif, limitation des tentatives, export, suppression, confidentialité GPS (pas de latitude ni de longitude enregistrée). `docs/conformite.md` décrit l’état Loi 25. Les textes juridiques complets sont des brouillons.

Non fait : audit de sécurité externe, désignation du responsable de la protection des renseignements personnels, hébergement de production de cette plateforme.

## Tests

Exécutés le 26 décembre 2026 sur ce lot, après les modifications :

| Commande                | Résultat                                                                   |
| ----------------------- | -------------------------------------------------------------------------- |
| `npm run format:check`  | tous les fichiers conformes                                                |
| `npm run lint`          | succès                                                                     |
| `npm run typecheck`     | succès                                                                     |
| `npm test`              | 134 fichiers, 1960 tests réussis                                           |
| `npm run verif`         | marque, prix et fichiers publics conformes                                 |
| `npm run build`         | succès, 99 pages générées                                                  |
| `npm run test:postgres` | 32 fichiers, 546 tests réussis, base locale jetable `runax_valuation_test` |

Après reconstruction, `/espaces` passe le contrôle d’accessibilité sur bureau et sur mobile (2 tests). `/en/espaces` répond 200, langue `en-CA`, écart de 48 px entre le paragraphe et la section sur mobile, et aucun défaut d’espacement sur bureau. La série anglaise complète n’a pas été relancée par Playwright : le port 3101 était déjà pris par un serveur d’aperçu local. Les chiffres d’un commit antérieur ne sont pas repris comme s’ils avaient été relancés.

Sur `bfee2d2`, l’intégration continue a échoué : `/espaces` et `/en/espaces` avaient 0 px entre le paragraphe d’introduction et la section des parcours, sur bureau et sur mobile. La cause est l’absence de la classe `pile` sur le conteneur.

## Dépendances externes

Next, React, pg, nodemailer, marked, fast-xml-parser, server-only. PostgreSQL 16 pour la suite dédiée. Stripe et Shopify restent fermés. Aucune clé n’est dans le dépôt.

## Écarts bloquants

- Paiement réel fermé.
- Connecteurs `non_connecte`.
- Applications natives absentes.
- Nutrition et marketplace absentes.
- Huit moteurs nommés incomplets, non branchés aux pages.
- `runax.ca` ne sert pas cette application. Shopify ne peut pas exécuter ce serveur Next.js.

## Validation indépendante

Aucune. Voir `independent-audit.md`.
