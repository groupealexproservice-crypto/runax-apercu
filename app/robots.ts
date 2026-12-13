import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { CHEMINS_HORS_INDEX } from '@/lib/seo';

// Rendu à chaque requête : l'adresse publique et l'ouverture à l'indexation sont lues au démarrage du serveur, pas
// figées au build. Un changement de domaine ne demande qu'un redémarrage (docs/deploiement.md, section « Domaine »).
export const dynamic = 'force-dynamic';

/** Tant que le site n'est pas ouvert à l'indexation, tout est fermé. */
export default function robots(): MetadataRoute.Robots {
  if (!config.indexable) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: [...CHEMINS_HORS_INDEX] }],
    sitemap: `${config.siteUrl}/sitemap.xml`,
  };
}
