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

| Commande                          | Rôle                                                                      |
| --------------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`                     | Serveur de développement                                                  |
| `npm run build`                   | Vérification des types (`astro check`) puis build statique dans `dist/`   |
| `npm run preview`                 | Sert `dist/` en local                                                     |
| `npm run lint`                    | ESLint (TypeScript strict, Astro)                                         |
| `npm run format` / `format:check` | Prettier                                                                  |
| `npm test`                        | Tests unitaires (Vitest)                                                  |
| `npm run test:e2e`                | Bout en bout, axe, débordement mobile (Playwright, après `npm run build`) |
| `npm run verif:marque`            | Mentions interdites, anciennes offres, intégrité du logo                  |
| `node scripts/verif-liens.mjs`    | Liens internes du site construit                                          |

## Variables d'environnement

Voir `.env.example`. Les valeurs vont dans l'hébergeur, jamais dans le dépôt.

| Variable           | Rôle                                             | Par défaut               | Qui la fournit                    |
| ------------------ | ------------------------------------------------ | ------------------------ | --------------------------------- |
| `SITE_URL`         | Adresse publique (canoniques, sitemap, hreflang) | adresse d'aperçu fictive | Le coach, à la mise en ligne      |
| `PUBLIC_INDEXABLE` | Ouvre l'indexation                               | `false`                  | Le coach, après son « oui » écrit |
| `PAYMENTS_ENABLED` | Active le paiement                               | `false`                  | Le coach, après son accord écrit  |
| `ALEX_ENABLED`     | Active l'assistant automatique « Alex »          | `false`                  | Le coach                          |

## Organisation

```
src/
  config/      drapeaux de fonctionnalité
  domain/      fonctions pures et testées (taxes, offre, formats, consentement…)
  i18n/        messages par langue, routes localisées, navigation
  styles/      jetons de design et base
  components/  composants Astro
  layouts/     gabarits (base, page légale)
  content/     contenus Markdown (pages légales), séparés du code
  pages/       routes (/fr/…, /en/…, /design)
tests/
  unit/        Vitest
  e2e/         Playwright et axe
scripts/       vérifications de marque et de liens
```

Documentation : `../docs/` (cadrage, architecture, direction artistique, à confirmer).
