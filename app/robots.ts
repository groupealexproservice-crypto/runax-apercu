import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { localePath } from '@/lib/i18n/locales';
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
    // Chaque chemin hors indexation, dans chaque langue servie (« /compte » et, si l'anglais est publié, « /en/compte »).
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: CHEMINS_HORS_INDEX.flatMap((chemin) => config.langues.map((langue) => localePath(langue, chemin))),
      },
    ],
    sitemap: `${config.siteUrl}/sitemap.xml`,
  };
}
