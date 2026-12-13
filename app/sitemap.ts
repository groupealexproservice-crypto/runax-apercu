import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { sitePages } from '@/lib/navigation';
import { estHorsIndex } from '@/lib/seo';

// Rendu à chaque requête : l'adresse publique et l'ouverture à l'indexation sont lues au démarrage du serveur, pas
// figées au build. Un changement de domaine ne demande qu'un redémarrage (docs/deploiement.md, section « Domaine »).
export const dynamic = 'force-dynamic';

/** Le sitemap est vide tant que l'aperçu n'est pas validé pour l'indexation. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!config.indexable) return [];
  return sitePages
    .filter((p) => !estHorsIndex(p.href))
    .map((p) => ({
      url: `${config.siteUrl}${p.href}`,
      changeFrequency: 'monthly',
      priority: p.href === '/' ? 1 : 0.6,
    }));
}
