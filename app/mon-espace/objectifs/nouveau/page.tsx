import type { Metadata } from 'next';
import { FormulaireObjectif } from '@/components/objectifs/FormulairesObjectif';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesObjectifs[await langueDeLaRequete()].ajouterTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  await exigerUsager('/mon-espace/objectifs/nouveau');
  const langue = await langueDeLaRequete();
  const t = textesObjectifs[langue];
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.ajouterTitre}
        lead={t.ajouterLead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/objectifs', label: t.metaTitre },
          { label: t.ajouterTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <FormulaireObjectif />
        </div>
      </section>
    </>
  );
}
