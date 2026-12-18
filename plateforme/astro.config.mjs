// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import rehypeTableaux from './src/plugins/rehype-tableaux.mjs';
import { equivalentsSitemap } from './src/i18n/routes.ts';

// Adresse publique : fixée par SITE_URL dans l'hébergeur. Par défaut, l'aperçu.
const site = process.env.SITE_URL ?? 'https://apercu.runax.invalid';

export default defineConfig({
  site,
  trailingSlash: 'never',
  build: { format: 'file' },
  i18n: {
    locales: ['fr', 'en'],
    defaultLocale: 'fr',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    preact(),
    // Seules les pages françaises sont annoncées tant que l'anglais n'est pas traduit.
    // Chaque page traduite annonce ses équivalents (hreflang, x-default) depuis la table des routes.
    sitemap({
      filter: (page) => new URL(page).pathname.startsWith('/fr'),
      serialize(item) {
        const liens = equivalentsSitemap(new URL(item.url).pathname.replace(/\/$/, ''), site);
        return liens.length ? { ...item, links: liens } : item;
      },
    }),
  ],
  markdown: { rehypePlugins: [rehypeTableaux] },
  security: { csp: true },
  prefetch: false,
});
