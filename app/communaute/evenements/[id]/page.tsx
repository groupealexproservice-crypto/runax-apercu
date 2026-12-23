import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { actionEvenement } from '@/lib/actions/social';
import { pageEvenement } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Événement',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/evenements/${id}`);
  const vue = await pageEvenement(usager.id, id);
  if (!vue) notFound();
  const { evenement } = vue;
  const moi = vue.participe;
  return (
    <>
      <PageHero
        kicker="Événement"
        title={evenement.titre}
        lead={`${evenement.lieu} · ${evenement.debutLe}. ${evenement.description || 'Aucune description.'}`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute/evenements', label: 'Événements' },
          { label: evenement.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            {vue.participants} inscription{vue.participants > 1 ? 's' : ''}. Aucun paiement n’est demandé.
          </p>
          <BoutonAdhesion
            action={actionEvenement}
            champ="evenementId"
            id={evenement.id}
            inscrit={Boolean(moi)}
            libelleRejoindre="M’inscrire"
            libelleQuitter="Annuler mon inscription"
          />
          {vue.estCreateur ? null : <FormulaireSignalement cibleType="evenement" cibleId={evenement.id} />}
        </div>
      </section>
    </>
  );
}
