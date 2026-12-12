import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { pagesBySection, sectionTitles, sitePages, type SiteSection } from '@/lib/navigation';

export const metadata: Metadata = {
  title: 'Plan du site',
  description: 'Toutes les pages publiées de RUNAX, par rubrique.',
  alternates: { canonical: '/plan-du-site' },
};

const ordre: SiteSection[] = ['accueil', 'apprendre', 'entrainement', 'sante', 'communaute', 'runax', 'legal'];

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Navigation"
        title="Plan du site"
        lead={`${sitePages.length} pages publiées, classées par rubrique.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Plan du site' }]}
      />
      <section className="sec">
        <div className="wrap">
          <div className="grid grid--3">
            {ordre.map((section) => {
              const pages = pagesBySection(section);
              if (pages.length === 0) return null;
              return (
                <nav key={section} aria-label={sectionTitles[section]} className="card">
                  <h2 style={{ fontSize: 'var(--fs-xl)', margin: 0 }}>{sectionTitles[section]}</h2>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                    {pages.map((p) => (
                      <li key={p.href}>
                        <Link href={p.href}>{p.title}</Link>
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
