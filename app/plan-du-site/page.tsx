import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPlanDuSite } from '@/lib/i18n/textes/plan-du-site';
import { pagesBySection, sitePages, titreDeLaPage, type SiteSection } from '@/lib/navigation';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesPlanDuSite[langue];
  return {
    title: t.titre,
    description: t.description,
    alternates: alternatesDe('/plan-du-site', langue, config.langues),
  };
}

const ordre: SiteSection[] = ['accueil', 'apprendre', 'entrainement', 'sante', 'communaute', 'runax', 'legal'];

/**
 * Toutes les pages de la carte du site, dans la langue de la requête. Sur une page anglaise, une page non traduite
 * garde son titre anglais ; son lien mène à la page française et le signale (Lien).
 */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesPlanDuSite[langue];
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead.replace('{n}', String(sitePages.length))}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.titre }]}
      />
      <section className="sec">
        <div className="wrap">
          <div className="grid grid--3">
            {ordre.map((section) => {
              const pages = pagesBySection(section);
              if (pages.length === 0) return null;
              return (
                <nav key={section} aria-label={t.rubriques[section]} className="card">
                  <h2 style={{ fontSize: 'var(--fs-xl)', margin: 0 }}>{t.rubriques[section]}</h2>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                    {pages.map((p) => (
                      <li key={p.href}>
                        <Lien href={p.href}>{titreDeLaPage(p, langue)}</Lien>
                      </li>
                    ))}
                  </ul>
                </nav>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
