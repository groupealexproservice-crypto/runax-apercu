# Architecture

Résumé du choix (détail dans `cadrage-lot-0.md`) : application **Astro** en TypeScript strict, pages de contenu en HTML statique sans JavaScript, outils en îlots Preact chargés seulement sur leur page. Shopify reste la boutique de runax.ca et n'est pas touché.

## Couches

| Couche | Dossier | Règle |
|---|---|---|
| Domaine | `plateforme/src/domain/` | Fonctions pures, sans dépendance à Astro ni au navigateur, testées par Vitest |
| Contenu | `plateforme/src/content/` | Markdown et JSON validés par schéma (collections Astro) |
| Messages | `plateforme/src/i18n/` | Une langue = un fichier typé ; une clé manquante casse le build |
| Présentation | `components/`, `layouts/`, `pages/` | Aucun calcul métier dans les composants |
| Fournisseurs | `plateforme/src/fournisseurs/` (lot 5) | Comptes, paiement, vidéo, mesure d'audience derrière des interfaces ; adaptateurs locaux par défaut |

## Drapeaux

`PAYMENTS_ENABLED`, `ALEX_ENABLED` et `PUBLIC_INDEXABLE` valent `false` par défaut (`src/config/flags.ts`). Seule la valeur exacte `true` les active.

## Langues

Routes préfixées `/fr/…` et `/en/…`, table unique dans `src/i18n/routes.ts`. Une page est déclarée `disponible` (elle existe) puis `traduite` (elle est indexable et annoncée dans hreflang). L'anglais existe en structure seulement.

## Sécurité

- CSP générée par Astro dans chaque page avec les empreintes exactes des scripts et styles (pas de `unsafe-inline`).
- En-têtes HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'` dans `public/_headers` (Cloudflare Pages ou Netlify).
- Aperçu fermé aux robots : `robots.txt` et `meta robots` en `noindex` tant que `PUBLIC_INDEXABLE` n'est pas vrai.
- Aucun secret dans le dépôt : `.env.example` ne contient que des noms.

## Intégration continue

`.github/workflows/plateforme-ci.yml`, à chaque pull request et à chaque envoi sur `plateforme-internationale` :
formatage, lint, tests unitaires, types et build, vérification de marque, liens internes, puis en parallèle Playwright (bout en bout, axe WCAG 2.2, débordement de 320 à 430 px) et Lighthouse CI (seuils 95).

Le score SEO de Lighthouse est en avertissement tant que l'aperçu est volontairement en `noindex` (Lighthouse pénalise une page bloquée aux robots). Il passe en seuil bloquant le jour où `PUBLIC_INDEXABLE` devient vrai.

## Hébergement visé

Cloudflare Pages (forfait gratuit) pour le site, Workers et D1 pour les routes serveur à partir du lot 5. Compte à ouvrir par le coach. Procédure de bascule dans `deploiement.md` (lot 8), jamais exécutée sans son « oui » écrit.

## Migration vers le mobile

Le domaine pur (`src/domain/`), les messages (`src/i18n/`) et les jetons de design se réutilisent tels quels dans une application React Native ou Capacitor.
