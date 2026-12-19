import type { Metadata } from 'next';
import { Bibliotheque } from '@/components/videos/Bibliotheque';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { videosDansLaLangue } from '@/lib/contenu/videos';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesVideos } from '@/lib/i18n/textes/videos';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesVideos[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/videos', langue, config.langues),
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesVideos[langue];
  const tNav = getT(langue);
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: tNav('nav.home') },
          { href: '/apprendre', label: tNav('nav.learn') },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          <Bibliotheque items={videosDansLaLangue(langue)} />
        </div>
      </section>
    </>
  );
}
