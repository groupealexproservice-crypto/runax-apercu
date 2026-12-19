import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { alternatesDe } from '@/lib/i18n/pages';
import { sitePages } from '@/lib/navigation';
import { estHorsIndex } from '@/lib/seo';

// Rendu à chaque requête : l'adresse publique et l'ouverture à l'indexation sont lues au démarrage du serveur, pas
// figées au build. Un changement de domaine ne demande qu'un redémarrage (docs/deploiement.md, section « Domaine »).
export const dynamic = 'force-dynamic';

/**
 * Le sitemap est vide tant que l'aperçu n'est pas validé pour l'indexation. Une page traduite dans une langue servie
 * (RUNAX_LANGUES) y figure dans chaque langue, avec ses versions liées (hreflang) ; une langue non publiée n'y est pas.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!config.indexable) return [];
  return sitePages
    .filter((p) => !estHorsIndex(p.href))
    .flatMap((p) => {
      const { languages } = alternatesDe(p.href, 'fr', config.langues);
      const adresses: [string, string][] = languages
        ? Object.entries(languages).filter(([cle]) => cle !== 'x-default')
        : [['', p.href]];
      const versions = languages
        ? { languages: Object.fromEntries(adresses.map(([cle, chemin]) => [cle, `${config.siteUrl}${chemin}`])) }
        : undefined;
      return adresses.map(([, chemin]) => ({
        url: `${config.siteUrl}${chemin}`,
        changeFrequency: 'monthly' as const,
        priority: p.href === '/' ? 1 : 0.6,
        ...(versions ? { alternates: versions } : {}),
      }));
    });
}
