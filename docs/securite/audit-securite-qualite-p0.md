# Audit sécurité, qualité et performance — P0

Date des mesures : 26 décembre 2026.  
Branche de départ : `feature/challenges-and-recap` (commit `e40afc7`, pull request nº 24 déjà fusionnée).  
Périmètre : en-têtes HTTP, CSRF / XSS / injection, RBAC, limitation de débit, secrets `RUNAX_*`, isolation des données, non-exposition Strava, WCAG 2.2 AA.  
Hors périmètre de ce chantier : `docs/operations/`, `docs/valuation/`, `lib/intelligence/`, `docker/`, migrations SQL, `main`, DNS, Shopify.

Aucune donnée personnelle réelle n’a été utilisée. Les comptes de test portent un pseudo `test-…` et une adresse `example.test`.

## Contrôles exécutés

| Contrôle            | Méthode                                                                                                               | Résultat                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| En-têtes HTTP       | `next.config.ts`, `proxy.ts`, `curl -sSI` sur le serveur construit (`next start`, port 3100)                          | Conformes, y compris sur `/`, `/api/sante` et `/administration` |
| CSP                 | Nonce par requête, `frame-ancestors 'none'`, `object-src 'none'`, pas de `unsafe-inline` sur `script-src`             | Conforme                                                        |
| CSRF                | Cookie de session `HttpOnly`, `SameSite=lax`, `Secure` en production ; actions serveur Next.js ; `form-action 'self'` | Contrôles en place                                              |
| XSS                 | Markdown assaini, CSP à nonce, pseudo limité à `[A-Za-z0-9_-]`                                                        | Contrôles en place                                              |
| Injection SQL       | Dépôts PostgreSQL paramétrés (`$1`…) ; identifiants forgés rendus introuvables                                        | Contrôles en place                                              |
| XXE                 | GPX / TCX : DTD et entités refusées avant analyse                                                                     | Contrôle en place                                               |
| RBAC                | Pages `/administration/*` : session exigée, `notFound()` hors équipe ; `exigerEquipe` côté serveur                    | Contrôles en place                                              |
| Isolation           | Journal, sortie, récap API : une personne ne lit pas les données d’une autre                                          | Contrôles en place                                              |
| Coach               | Sans affectation active, le journal d’un athlète est refusé ; une sortie Strava reste invisible au coach assigné      | Contrôles en place                                              |
| Limitation de débit | `autoriser()` par IP et par courriel ; e2e s’appuie sur `X-Forwarded-For`                                             | Contrôles en place, durcis                                      |
| Secrets `RUNAX_*`   | `.env.example` : noms seulement ; clé du second facteur obligatoire en production                                     | Contrôles en place                                              |
| Strava              | Ni partage, ni IA, ni coach, ni image de récap                                                                        | Contrôles en place                                              |
| WCAG 2.2 AA         | Playwright + axe-core, 47 pages publiées, projet Chromium                                                             | 54 tests réussis, 0 violation                                   |
| Qualité             | `lint`, `typecheck`, `format:check`, `npm test`, `verif`, `build`, `test:postgres`                                    | 100 %                                                           |

## Faiblesses corrigées

1. **Webhook Stripe sans borne de lecture.** `requete.text()` lisait tout le corps. Un envoi trop long est maintenant coupé à 64 Kio (même règle que les connecteurs) et répond 413, sans tout charger.
2. **`X-Forwarded-For` acceptait n’importe quel texte.** Un client pouvait choisir la case de limitation. Seul un dernier maillon qui est une adresse IPv4 ou IPv6 est retenu ; sinon la case est `inconnue`.
3. **`suiteSure` trop étroite.** Les variantes `/%2f%2f…`, les caractères de contrôle et un chemin décodé en `//` sont refusés : la redirection après connexion reste interne.
4. **En-têtes manquants.** Ajout de `X-Permitted-Cross-Domain-Policies: none` et `Origin-Agent-Cluster: ?1` sur tout le site.

Aucun parcours existant n’a été retiré. Les adresses de test e2e (`203.0.113.x`, `198.51.100.x`) restent des IP valides.

## Résultats mesurés

### Tests

- `npm run lint` : réussi
- `npm run typecheck` : réussi
- `npm run format:check` : réussi
- `npm test` : **141 fichiers, 1994 tests réussis** (dont 30 dans `tests/securite/`)
- `npm run verif` : réussi
- `npm run build` : réussi (101 pages)
- `npm run test:postgres` : **32 fichiers, 549 tests réussis** (PostgreSQL 16 local, base jetable)

### Temps de réponse (serveur construit, une requête locale, 26 décembre 2026)

| Adresse             | Code                  | Temps                                    |
| ------------------- | --------------------- | ---------------------------------------- |
| `/`                 | 200                   | 16 ms (5 passages suivants : 10 à 14 ms) |
| `/outils`           | 200                   | 30 ms                                    |
| `/compte/connexion` | 200                   | 19 ms                                    |
| `/api/sante`        | 200                   | 3 ms                                     |
| `/api/challenges`   | 200                   | 7 ms                                     |
| `/administration`   | 307 vers la connexion | 17 ms                                    |
| `/mon-espace`       | 307 vers la connexion | 50 ms                                    |

Ces temps sont ceux d’une machine de développement, sans réseau public. Ils ne remplacent pas une mesure chez l’hébergeur.

### Accessibilité WCAG 2.2 AA

`npx playwright test tests/e2e/parcours.spec.ts --project=chromium` : **54 réussis**.  
Chaque page publiée de ce fichier répond 200 et `verifierAccessibilite` (axe WCAG 2.2 AA, contrastes, espacement, 320 px, mouvement réduit) ne signale aucune violation.

La série complète `npm run e2e` (bureau et mobile, PostgreSQL) reste celle de la CI (`.github/workflows/plateforme-ci.yml`). Elle n’a pas été relancée en entier dans cet environnement.

### En-têtes observés sur `/`

- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `X-Permitted-Cross-Domain-Policies: none`
- `Origin-Agent-Cluster: ?1`
- `Permissions-Policy` : caméra, micro, paiement et USB coupés ; géolocalisation limitée à l’origine
- CSP à nonce, `upgrade-insecure-requests` absent en HTTP local (ajouté dès que `NEXT_PUBLIC_SITE_URL` est en `https`)
- `/administration` : `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, redirection 307

## Points restants (infrastructure externe)

Ces points ne se ferment pas dans le dépôt seul. Aucune mise en production n’est faite ici.

1. **Proxy de l’hébergeur.** Il doit ajouter l’adresse réelle du client à la fin de `X-Forwarded-For` et ne pas laisser le client écrire le dernier maillon (`docs/mise-en-ligne.md`, § 4.3.4). Sans cela, plusieurs personnes peuvent partager la même limite, ou un client peut encore présenter une IP fictive.
2. **TLS et HSTS en production.** HSTS est déjà envoyé ; le certificat et la redirection HTTPS appartiennent à l’hébergeur. `runax.ca` n’a pas été modifié.
3. **Secrets.** `RUNAX_CLE_SECOND_FACTEUR`, `RUNAX_DATABASE_URL`, SMTP, Stripe : à saisir chez l’hébergeur, jamais dans Git.
4. **Sauvegardes, supervision `/api/sante`, journaux.** Planification et rétention hors application (`docs/sauvegardes.md`, `docs/mise-en-ligne.md`).
5. **WAF / limitation en bordure.** La limitation applicative ne remplace pas une protection de l’hébergeur contre un déni de service volumétrique.
6. **Paiement, DNS, Shopify.** Coupés ou non touchés, conformément à la consigne.
7. **Série e2e complète bureau + mobile.** À relancer en CI avant toute ouverture.

## Fichiers de ce chantier

- Correctifs : `app/api/stripe/webhook/route.ts`, `app/api/integrations/[fournisseur]/webhook/route.ts`, `lib/serveur/corps-requete.ts`, `lib/serveur/requete.ts`, `lib/domain/comptes.ts`, `next.config.ts`
- Tests : `tests/securite/*.test.ts`, `vitest.config.ts`
- Rapport : `docs/securite/audit-securite-qualite-p0.md`
