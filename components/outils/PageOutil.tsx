import type { ReactNode } from 'react';
import { PageHero } from '@/components/ui/PageHero';

/** Mise en page commune des outils : fil d'Ariane, titre, description, puis l'outil. */
export function PageOutil({ titre, lead, children }: { titre: string; lead: string; children: ReactNode }) {
  return (
    <>
      <PageHero
        kicker="Outils"
        title={titre}
        lead={lead}
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/outils', label: 'Outils' }, { label: titre }]}
      />
      <section className="sec" aria-label="Outil">
        <div className="wrap--narrow">{children}</div>
      </section>
    </>
  );
}
