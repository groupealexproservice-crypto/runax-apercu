import type { Metadata } from 'next';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesPlans[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/entrainement/plans', langue, config.langues),
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesPlans[langue];
  const usager = await usagerCourant();
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/entrainement', label: t.fil.entrainement },
          { label: t.fil.page },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <GenerateurPlan connecte={usager !== null} />
        </div>
      </section>
    </>
  );
}
