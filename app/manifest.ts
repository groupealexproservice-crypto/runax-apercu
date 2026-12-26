import type { MetadataRoute } from 'next';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { DESCRIPTION_SITE } from '@/lib/seo';
import { COULEUR_BARRE, THEME_PAR_DEFAUT } from '@/lib/theme';

/**
 * Manifeste de l'application installable (A5), servi à /manifest.webmanifest. Les adresses sont relatives : il ne
 * dépend pas du domaine. Les icônes, provisoires, sont produites par `npm run icones` (scripts/marque.mjs).
 * Aucune publication dans l'App Store ni dans Google Play : l'installation se fait depuis le navigateur.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: MARQUE,
    short_name: MARQUE,
    description: DESCRIPTION_SITE,
    lang: 'fr-CA',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: COULEUR_BARRE[THEME_PAR_DEFAUT],
    theme_color: COULEUR_BARRE[THEME_PAR_DEFAUT],
    categories: ['sports', 'health', 'education'],
    prefer_related_applications: false,
    icons: [
      { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
