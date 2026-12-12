import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { sitePages } from '@/lib/navigation';

/** Le sitemap est vide tant que l'aperçu n'est pas validé pour l'indexation. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!config.indexable) return [];
  return sitePages
    .filter((p) => !p.href.startsWith('/outils/import'))
    .map((p) => ({
      url: `${config.siteUrl}${p.href}`,
      changeFrequency: 'monthly',
      priority: p.href === '/' ? 1 : 0.6,
    }));
}
