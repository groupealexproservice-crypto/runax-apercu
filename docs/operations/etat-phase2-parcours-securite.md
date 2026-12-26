# Phase II — Pôles D et B : parcours inter-espaces et protections

Date : 26 décembre 2026.  
Branche : `cursor/phase2-parcours-securite`.  
Base : `feature/challenges-and-recap` (`e40afc76`), plus les correctifs de la PR nº 27 (`64e756e`) et de la PR nº 31 (`6c447b2`).  
Consultation en lecture seule : `codex/benex-parcours-espaces` (`653e237`, PR nº 33). Aucune poussée vers `codex/*`, `main` ou `gh-pages`.

## Périmètre

- Priorité 5 : parcours navigateur et lectures serveur entre Athlète, Entraîneur, Laboratoire, Intelligence, Administration et coaching humain à 35 $ CA HT, paiement verrouillé.
- Priorité 6 : isolation des comptes, RBAC, TOTP, refus des faux IPv6 dans `X-Forwarded-For`, non-exposition Strava, absence de secret dans le dépôt.

Les drapeaux `STRIPE_PAYMENTS_ENABLED`, Shopify et la production `runax.ca` ne sont pas activés.

## Contrôles exécutés le 26 décembre 2026

| Commande                                | Résultat                          |
| --------------------------------------- | --------------------------------- |
| `npm run lint`                          | réussi                            |
| `npm run typecheck`                     | réussi                            |
| `npm run format:check`                  | réussi                            |
| `npm test`                              | 143 fichiers, 2002 tests réussis  |
| `npm run verif`                         | réussi (prix 35 $ CA HT conforme) |
| `npm run build`                         | réussi (101 pages)                |
| `npm run test:postgres`                 | 33 fichiers, 556 tests réussis    |
| Playwright JSON, bureau et mobile       | 396 réussis, 18 ignorés           |
| Playwright PostgreSQL, bureau et mobile | 412 réussis, 2 ignorés            |

Les parcours `tests/e2e/parcours-espaces.spec.ts` et `tests/e2e/coaching.spec.ts` ont réussi sur les deux stockages, bureau et mobile.

## Fichiers

- `tests/e2e/parcours-espaces.spec.ts`
- `tests/partages/isolation-rbac.ts`
- `tests/securite/isolation-rbac.test.ts`
- `tests/securite/secrets.test.ts`
- `tests/postgres/isolation-rbac.test.ts`
- `playwright.config.ts` (comptes équipe de test `admin-espaces-…`)
