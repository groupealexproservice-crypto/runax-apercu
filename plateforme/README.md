# RUNAX, plateforme internationale

Plateforme d'apprentissage et d'entraînement à la course à pied. Astro, TypeScript strict, îlots Preact pour les outils.
Elle fonctionne entièrement en mode démonstration, sans aucune clé externe.

## Installation

```bash
cd plateforme
npm ci
npm run dev        # http://localhost:4321/fr
```

Node.js 22 ou plus récent.

## Commandes

| Commande                                               | Rôle                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------- |
| `npm run dev`                                          | Serveur de développement                                                  |
| `npm run build`                                        | Vérification des types (`astro check`) puis build statique dans `dist/`   |
| `npm run preview`                                      | Sert `dist/` en local                                                     |
| `npm run lint`                                         | ESLint (TypeScript strict, Astro)                                         |
| `npm run format` / `format:check`                      | Prettier                                                                  |
| `npm test`                                             | Tests unitaires (Vitest)                                                  |
| `npm run test:e2e`                                     | Bout en bout, axe, débordement mobile (Playwright, après `npm run build`) |
| `npm run verif:marque`                                 | Mentions interdites, anciennes offres, intégrité du logo                  |
| `node scripts/verif-liens.mjs`                         | Liens internes du site construit                                          |
| `npm run verif:seo`                                    | Titres, canoniques, hreflang, JSON-LD et sitemap du site construit        |
| `npm run images:og`                                    | Régénère les images de partage (ffmpeg et ImageMagick requis)             |
| `npx playwright test -c playwright.captures.config.ts` | Captures des pages clés à 1440, 375 et 320 px (dossier `captures/`)       |

## Variables d'environnement

Voir `.env.example`. Les valeurs vont dans l'hébergeur, jamais dans le dépôt.

| Variable           | Rôle                                             | Par défaut               | Qui la fournit                                                   |
| ------------------ | ------------------------------------------------ | ------------------------ | ---------------------------------------------------------------- |
| `SITE_URL`         | Adresse publique (canoniques, sitemap, hreflang) | adresse d'aperçu fictive | Le coach, à la mise en ligne                                     |
| `PUBLIC_INDEXABLE` | Ouvre l'indexation                               | `false`                  | Le coach, après son « oui » écrit                                |
| `PAYMENTS_ENABLED` | Active le paiement                               | `false`                  | Le coach, après son accord écrit                                 |
| `ALEX_ENABLED`     | Active l'assistant automatique « Alex »          | `false`                  | Le coach                                                         |
| `COMPTES_ENABLED`  | Comptes membres côté serveur                     | `false`                  | Après ouverture de l'hébergeur et de la base (`docs/comptes.md`) |

## Organisation

```
src/
  config/      drapeaux de fonctionnalité
  domain/      fonctions pures et testées (taxes, offre, plan, allures, traces, cours, progression…)
  ilots/       outils interactifs (Preact) : minuteur, plan, progression, vidéothèque…
  lib/         catalogue des cours, référencement (JSON-LD, images de partage)
  i18n/        messages par langue, routes localisées, navigation
  styles/      jetons de design et base
  components/  composants Astro
  layouts/     gabarits (base, page légale)
  content/     contenus Markdown (pages légales, cours), séparés du code
  pages/       routes (/fr/…, /en/…, /design)
tests/
  unit/        Vitest
  e2e/         Playwright et axe
  captures/    captures d'écran des pages clés
scripts/       vérifications (marque, liens, référencement) et génération de médias
public/        polices, logo, images de partage, vidéo de démonstration, service worker
```

## Documentation

Dans `../docs/` : `cadrage-lot-0.md`, `architecture.md`, `direction-artistique.md`, `moteur-plan.md`, `comptes.md`, `videotheque.md`, `seo.md`, `deploiement.md` (avec retour arrière), `conformite-loi25.md`, `efvp.md`, `licences-medias.md`, `a-confirmer.md` et `rapport-final.md`.
