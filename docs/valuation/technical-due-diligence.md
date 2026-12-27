# Diligence technique

Date : 26 décembre 2026. Branche de ce relevé : `cursor/phase2-integration-lot3`.

## Architecture

Next.js 16.5.1, React 19.3.1, TypeScript, Node >= 22.13. Un compte, huit espaces. Stockage JSON local ou PostgreSQL via `pg`. Migrations `0001` à `0027`. Le journal des sorties est la seule source des séances.

Les volumes de lignes d’un relevé antérieur ne sont pas repris ici comme s’ils avaient été recomptés. Fichiers de test lus dans ce lot : 158 fichiers unitaires et de sécurité, 32 fichiers PostgreSQL, 25 fichiers de parcours. Ces comptes décrivent le dépôt ; ils ne sont pas une valeur.

## Sécurité et confidentialité

Présents dans le code : sessions, second facteur facultatif, limitation des tentatives, export, suppression, confidentialité GPS (pas de latitude ni de longitude enregistrée). `docs/conformite.md` décrit l’état Loi 25. Les textes juridiques complets sont des brouillons.

Non fait : audit de sécurité externe, désignation du responsable de la protection des renseignements personnels, hébergement de production de cette plateforme.

## Tests

Exécutés le 26 décembre 2026 sur `cursor/phase2-integration-lot3`, après intégration des PR nº 34, nº 37 et nº 31 :

| Commande                | Résultat                                     |
| ----------------------- | -------------------------------------------- |
| `npm run format:check`  | `All matched files use Prettier code style!` |
| `npm run lint`          | code 0                                       |
| `npm run typecheck`     | code 0                                       |
| `npm test`              | 158 fichiers, 2051 tests réussis             |
| `npm run verif`         | marque, prix et fichiers publics conformes   |
| `npm run build`         | succès, 103 pages générées                   |
| `npm run test:postgres` | 32 fichiers, 551 tests réussis               |
| `npm run e2e`           | 402 réussis, 18 ignorés                      |

Les chiffres d’un commit antérieur ne sont pas repris comme s’ils avaient été relancés. 125 000 $ et 213 750 $ restent deux estimations distinctes. 500 000 $ reste une cible.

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
