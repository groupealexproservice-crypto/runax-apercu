import { PageHero } from '@/components/ui/PageHero';
import type { PagePerformance as Contenu } from '@/lib/contenu/performance-espaces';
import type { Locale } from '@/lib/i18n/locales';

export function PagePerformance({ contenu, langue }: { contenu: Contenu; langue: Locale }) {
  return (
    <>
      <PageHero
        kicker="BENEX ATHLETIC"
        title={contenu.titre[langue]}
        lead={contenu.lead[langue]}
        crumbs={[{ href: '/', label: langue === 'en' ? 'Home' : 'Accueil' }, { label: contenu.titre[langue] }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {contenu.sections.map((section) => (
            <article key={section.titre.fr}>
              <h2>{section.titre[langue]}</h2>
              <p>{section.texte[langue]}</p>
            </article>
          ))}
          <p className="callout">{contenu.suite[langue]}</p>
          <p className="small">
            {langue === 'en'
              ? 'Athlete and coach. Educational content only.'
              : 'Athlète et coach. Contenu éducatif seulement.'}
          </p>
        </div>
      </section>
    </>
  );
}
