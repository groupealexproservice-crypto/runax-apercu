# Architecture

## Pile

- **Next.js 16** (App Router), **React 19**, **TypeScript 6** en mode strict (`noUncheckedIndexedAccess`).
- Pas de base de données ni de compte pour l'instant : les pages sont du contenu statique rendu à la requête, et les outils
  fonctionnent dans le navigateur.
- Tests : **Vitest** (unitaires), **Playwright** et **axe-core** (bout en bout, accessibilité).
- Qualité : ESLint 9 (règles Next.js), Prettier, script de vérification de marque.

## Rendu

Toutes les routes sont rendues à la requête (`connection()` dans `app/layout.tsx`). Ce choix est imposé par le nonce du
CSP : un nonce n'existe qu'au rendu dynamique. Les pages restent légères (peu de JavaScript, pas de données distantes).

## Sécurité

- `proxy.ts` : nonce unique par requête, CSP stricte (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`).
- `next.config.ts` : HSTS, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, sans `X-Powered-By`.
- Les formulaires et les clés restent côté serveur. Aucune clé n'est dans le dépôt.

## Domaine pur

`lib/domain/` ne dépend ni du DOM ni de l'horloge : les horodatages sont fournis par l'appelant. Les fonctions sont testées
dans `tests/unit/`. Les interfaces (`components/outils/`) n'y ajoutent que l'affichage.

| Module                        | Rôle                                                                  |
| ----------------------------- | --------------------------------------------------------------------- |
| `temps.ts`                    | Lecture et affichage des temps et allures                             |
| `riegel.ts`                   | Estimation de temps sur une autre distance (estimation, pas promesse) |
| `intervalles.ts`, `chrono.ts` | Minuteur d'efforts et chronomètre à horodatages                       |
| `taxes.ts`                    | TPS 5 % et TVQ 9,975 % (Québec), montants en cents                    |
| `plan.ts`                     | Générateur de plan d'exemple, validé et testé                         |
| `videotheque.ts`              | Filtres, recherche et tri, sans accents ni casse                      |
| `traces.ts`, `fit.ts`         | Lecture GPX, TCX et FIT, résumé de sortie, profil d'altitude          |

## Contenu

- `lib/contenu/` : pages de contenu (types dans `types.ts`), registre dans `index.ts`.
- `lib/navigation.ts` : carte du site utilisée par l'en-tête, le pied, le plan du site, le sitemap et la recherche d'Alex.
- `messages/fr.json` : libellés d'interface. La version anglaise n'est pas publiée (`publishedLocales`).

## À venir (non construit)

Comptes et base de données (Supabase, avec politiques RLS), abonnements (Stripe, mode test), vidéos (fournisseur derrière une
interface `VideoProvider`), communauté et connecteurs de montres. Voir `docs/feuille-de-route.md`.
