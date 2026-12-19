import type { Metadata } from 'next';
import { SuiviDirect } from '@/components/journal/SuiviDirect';
import { PageHero } from '@/components/ui/PageHero';
import { dateDuJour } from '@/lib/domain/validation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Suivi en direct',
  robots: { index: false, follow: false },
};

export default async function Page() {
  await exigerUsager('/mon-espace/sorties/direct');
  return (
    <>
      <PageHero
        kicker="Mon journal"
        title="Chronomètre et suivi"
        lead="Le GPS n’est demandé qu’après votre accord. Si vous le refusez, le chronomètre reste utilisable."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/sorties', label: 'Mon journal' },
          { label: 'Suivi' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <SuiviDirect date={dateDuJour(new Date())} />
        </div>
      </section>
    </>
  );
}
