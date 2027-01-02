# SEC-P0-A — preuves de validation

Relevé : 2 janvier 2027. Agent : GROK-02. Branche : `grok/sec-p0a-validation`. Base : `40e88079bf2db1178805debbca239fbb92a28c53`. Premier commit de preuves : `8bcd827f4f78c1a8e2cf06bddd22b4319c6d1ddf`.

Comptes et contenus fictifs seulement. Une capture d’écran n’est pas une preuve. Chaque ligne ci-dessous est un test serveur automatisé.

## Définition retenue

Sources : `docs/operations/RUNAX_SECURITY_STATUS.md` (branche `grok/runax-master-finalization-production`), `docs/securite/acces-autrui.md`, `docs/passation.md`, directive 01 §09, registre #46.

SEC-P0-A : prouver qu’aucune personne ne lit la donnée d’une autre — pages, routes, nombres, courriels, images, retraits, y compris pendant des consultations simultanées — sur JSON et PostgreSQL, en français et en anglais.

Critères de clôture officiels :

1. Passage complet rejoué (`RUNAX_P0A_COMPLET=1`) sur le SHA contrôlé, chaque stockage.
2. Réponses de formulaires relues.
3. Relecture indépendante.

La mission GROK-02 demande aussi de rejouer, par test serveur, l’autorisation, le RBAC, l’isolation entre comptes, le TOTP, les sessions, les en-têtes et les limites de débit. Ces contrôles sont listés à part : ils ne remplacent pas la définition de SEC-P0-A.

## Critère → test → résultat brut → statut

| Critère                                 | Test                                                                                                                                                     | Résultat brut                                                                                                               | Statut          |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Lectures classées, JSON                 | `npx vitest run tests/securite tests/unit/sec-p0a-*.test.ts`                                                                                             | 16 fichiers, 89 tests réussis (extrait sécurité + P0-A + TOTP + limitation) ; premier passage élargi 17 fichiers, 107 tests | Clos localement |
| Lectures classées, PostgreSQL           | `npm run test:postgres -- tests/postgres/sec-p0a-lectures.test.ts tests/postgres/sec-p0a-consentement-alertes.test.ts tests/postgres/limitation.test.ts` | `Test Files  3 passed (3)` / `Tests  25 passed (25)`                                                                        | Clos localement |
| Toutes les adresses, passage court JSON | `npx playwright test tests/e2e/sec-p0a-pages.spec.ts` (FR chromium, EN mobile)                                                                           | Inclus dans la série JSON : 16 réussis, 2 exclus prévus                                                                     | Clos localement |
| Passage complet JSON                    | `RUNAX_P0A_COMPLET=1 npx playwright test tests/e2e/sec-p0a-pages.spec.ts --workers=1`                                                                    | `✓ chromium … (1.6m)` / `✓ mobile … (1.6m)` / `2 passed (3.3m)`                                                             | Clos localement |
| Passage complet PostgreSQL              | Même commande, `RUNAX_STOCKAGE=postgres`, base `runax_e2e` migrée (42 migrations)                                                                        | `✓ chromium … (1.3m)` / `✓ mobile … (1.3m)` / `2 passed (2.7m)`                                                             | Clos localement |
| Retrait confirmé, JSON et PG            | `tests/e2e/sec-p0a-retraits.spec.ts`                                                                                                                     | JSON et PG : chromium et mobile réussis                                                                                     | Clos localement |
| Retrait pendant la vue coach            | `tests/e2e/sec-p0a-http-concurrence.spec.ts`                                                                                                             | JSON 10,7 s ; PG 13,9 s. La réponse suivie montre encore A (12,34) et plus B                                                | Clos localement |
| Alertes de santé et accord              | `tests/e2e/sec-p0a-http-lectures.spec.ts`                                                                                                                | JSON et PG, FR et EN réussis                                                                                                | Clos localement |
| Organisations                           | `tests/e2e/sec-p0a-organisations-http.spec.ts`                                                                                                           | JSON et PG, FR et EN réussis                                                                                                | Clos localement |
| Réponses de formulaires                 | `tests/e2e/sec-p0a-formulaires.spec.ts` + `tests/securite/carte-actions.test.ts`                                                                         | 184 actions du code = 184 du manifeste. JSON FR 23,1 s, EN 23,4 s ; PG FR 22,8 s, EN 22,8 s. Aucune marque lue sans droit   | Clos localement |
| Formulaires déjà joués                  | `tests/e2e/qa-reponses-formulaires.spec.ts`                                                                                                              | JSON : 4 réussis (FR/EN)                                                                                                    | Clos localement |
| Relecture indépendante                  | Aucun agent distinct de GROK-02 n’a relu ces preuves                                                                                                     | Non exécutée                                                                                                                | **Ouvert**      |
| Autorisation / isolation HTTP           | `tests/e2e/sec-p0a-controles.spec.ts`                                                                                                                    | Bob ne lit ni la sortie privée ni l’export d’Ana ; visiteur 401                                                             | Clos localement |
| RBAC administration                     | Même test                                                                                                                                                | Membre refusé ; équipe 200                                                                                                  | Clos localement |
| Sessions                                | Même test                                                                                                                                                | Jeton inconnu 401 ; cookie `HttpOnly; Secure; SameSite=lax`                                                                 | Clos localement |
| TOTP                                    | Même test                                                                                                                                                | Mot de passe seul n’ouvre plus la session ; code TOTP ouvre la session                                                      | Clos localement |
| En-têtes                                | Même test, serveur construit                                                                                                                             | HSTS, nosniff, DENY, CSP à nonce hors `/api/*` (le proxy exclut `/api`)                                                     | Clos localement |
| Limite de débit                         | Même test + `tests/unit/limitation.test.ts` + `tests/postgres/limitation.test.ts`                                                                        | 12 échecs de connexion : message de limite ; suites unitaires vertes                                                        | Clos localement |

Série JSON complète des parcours P0-A (2 janvier 2027, Node 22) :

```
Running 18 tests using 1 worker
  ✓  … qa-reponses-formulaires … (FR/EN)
  ✓  … sec-p0a-controles …
  ✓  … sec-p0a-formulaires … (FR/EN)
  ✓  … sec-p0a-http-concurrence …
  ✓  … sec-p0a-http-lectures … (FR/EN)
  ✓  … sec-p0a-organisations-http … (FR/EN)
  ✓  … sec-p0a-pages … (FR/EN)
  ✓  … sec-p0a-retraits … (FR/EN)
  2 skipped
  16 passed (3.3m)
```

Série PostgreSQL :

```
Running 14 tests using 1 worker
  ✓  … contrôles, formulaires, concurrence, lectures, organisations, pages, retraits (FR/EN)
  2 skipped
  12 passed (2.7m)
```

## Failles

Aucune lecture sans droit n’a été reproduite sur `40e88079` ni après les ajouts de tests. Aucun correctif serveur n’a été nécessaire. GROK-01 n’a donc aucun fichier serveur à consolider pour cette validation.

Le 307 / `NEXT_REDIRECT` de `/mon-espace/coach` pendant un retrait concurrent est le comportement déjà en place : la page relit tout plutôt que de rendre un choix périmé. Le test vérifie maintenant la réponse suivie, pas seulement une lecture ultérieure.

## Ce qui reste ouvert pour clore SEC-P0-A

1. **Relecture indépendante** des présentes preuves (critère officiel). GROK-10 est l’auditeur prévu ; GROK-02 ne peut pas se relire lui-même.
2. CI GitHub 4/4 du SHA de cette branche (`qualite`, `parcours`, `postgres`, `docker-preprod`) — un résultat local n’est pas une CI.
3. Limites déjà écrites dans `docs/securite/acces-autrui.md` et non élargies ici : page déjà affichée avant un retrait, notes de 1 à 10 dans le HTML, compteurs, un seul jeu fictif, accès direct à la base.

SEC-P0-A **n’est pas clos** tant que la relecture indépendante et la CI 4/4 du SHA exact manquent. Production : NO-GO.

## Hors périmètre respecté

- SEC2 (`tests/**/sec2-*`, reprise) : non modifié, réservé par Claude.
- UI bureau, paiements, `docs/operations/RUNAX_*` : non modifiés.
- Commentaire d’ouverture et de clôture sur l’issue #46 : l’intégration GitHub de cet agent est en lecture seule (`403 Resource not accessible by integration`). Le texte de réservation et le rapport doivent être reportés dans #46 par un compte qui peut écrire.
