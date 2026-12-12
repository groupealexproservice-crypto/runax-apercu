import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { CHEMINS_HORS_INDEX } from '@/lib/seo';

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
