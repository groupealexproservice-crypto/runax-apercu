import type { MetadataRoute } from 'next';
import { config } from '@/lib/config';
import { alternatesDe } from '@/lib/i18n/pages';
import { sitePages } from '@/lib/navigation';
import { estHorsIndex } from '@/lib/seo';
import { catalogueCampagnes } from '@/lib/serveur/campagnes';
import { catalogueStages } from '@/lib/serveur/stages';

// Rendu à chaque requête : l'adresse publique et l'ouverture à l'indexation sont lues au démarrage du serveur, pas
// figées au build. Un changement de domaine ne demande qu'un redémarrage (docs/deploiement.md, section « Domaine »).
export const dynamic = 'force-dynamic';

/**
 * Le sitemap est vide tant que l'aperçu n'est pas validé pour l'indexation. Une page traduite dans une langue servie
 * (RUNAX_LANGUES) y figure dans chaque langue, avec ses versions liées (hreflang) ; une langue non publiée n'y est pas.
 * Les challenges collectifs publiés s'y ajoutent, sauf une démonstration, et les stages publiés.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!config.indexable) return [];
  const challenges = (await catalogueCampagnes()).filter((c) => !c.demonstration).map((c) => `/challenges/${c.slug}`);
  const stages = (await catalogueStages()).map((s) => `/espaces/camps/${s.slug}`);
  const pages = sitePages.map((p) => p.href).filter((href) => !estHorsIndex(href));
  return [...pages, ...challenges, ...stages].flatMap((href) => {
    const { languages } = alternatesDe(href, 'fr', config.langues);
    const adresses: [string, string][] = languages
      ? Object.entries(languages).filter(([cle]) => cle !== 'x-default')
      : [['', href]];
    const versions = languages
      ? { languages: Object.fromEntries(adresses.map(([cle, chemin]) => [cle, `${config.siteUrl}${chemin}`])) }
      : undefined;
    return adresses.map(([, chemin]) => ({
      url: `${config.siteUrl}${chemin}`,
      changeFrequency: 'monthly' as const,
      priority: href === '/' ? 1 : 0.6,
      ...(versions ? { alternates: versions } : {}),
    }));
  });
}
