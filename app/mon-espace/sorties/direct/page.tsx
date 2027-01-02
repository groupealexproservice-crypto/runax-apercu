import type { Metadata } from 'next';
import { SuiviDirect } from '@/components/journal/SuiviDirect';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesSuivi } from '@/lib/i18n/textes/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesSuivi[await langueDeLaRequete()];
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  await exigerUsager('/mon-espace/sorties/direct');
  const langue = await langueDeLaRequete();
  const t = textesSuivi[langue];
  const { fil } = textesEspace[langue];
  return (
    <>
      <PageHero
        kicker={fil.journal}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: fil.espace },
          { href: '/mon-espace/sorties', label: fil.journal },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau page-bureau--lecture">
          <SuiviDirect />
        </div>
      </section>
    </>
  );
}
