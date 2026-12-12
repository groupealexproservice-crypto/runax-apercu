// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import rehypeTableaux from './src/plugins/rehype-tableaux.mjs';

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
    sitemap({ filter: (page) => page.includes('/fr') }),
  ],
  markdown: { rehypePlugins: [rehypeTableaux] },
  security: { csp: true },
  prefetch: false,
});
