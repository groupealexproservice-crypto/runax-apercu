import type { Metadata } from 'next';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { PageHero } from '@/components/ui/PageHero';
import { enregistrerSortie } from '@/lib/actions/journal';
import { dateDuJour } from '@/lib/domain/validation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Nouvelle sortie',
  robots: { index: false, follow: false },
};

export default async function Page() {
  await exigerUsager('/mon-espace/sorties/nouvelle');
  return (
    <>
      <PageHero
        kicker="Mon journal"
        title="Nouvelle sortie"
        lead="Saisissez les chiffres de votre sortie. Elle reste privée jusqu’à ce que vous la partagiez."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/sorties', label: 'Mon journal' },
          { label: 'Nouvelle sortie' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <FormulaireSortie
            action={enregistrerSortie}
            valeurs={{ date: dateDuJour(new Date()) }}
            libelleBouton="Enregistrer la sortie"
            annulerHref="/mon-espace/sorties"
          />
        </div>
      </section>
    </>
  );
}
