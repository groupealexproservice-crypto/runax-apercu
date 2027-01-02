import type { Metadata } from 'next';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { PageHero } from '@/components/ui/PageHero';
import { enregistrerSortie } from '@/lib/actions/journal';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].nouvelle;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  await exigerUsager('/mon-espace/sorties/nouvelle');
  const langue = await langueDeLaRequete();
  const textes = textesEspace[langue];
  const t = textes.nouvelle;
  return (
    <>
      <PageHero
        kicker={textes.fil.journal}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textes.fil.espace },
          { href: '/mon-espace/sorties', label: textes.fil.journal },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau page-bureau--lecture">
          <FormulaireSortie
            action={enregistrerSortie}
            valeurs={{ date: dateDuJour(new Date()) }}
            libelleBouton={t.bouton}
            annulerHref="/mon-espace/sorties"
          />
        </div>
      </section>
    </>
  );
}
