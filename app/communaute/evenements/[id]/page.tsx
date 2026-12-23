import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/social/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { actionEvenement } from '@/lib/actions/social';
import { stockageDe } from '@/lib/serveur/depots';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Événement',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/evenements/${id}`);
  const evenement = await stockageDe().lire((d) => d.social.evenement(id));
  if (!evenement || evenement.masque) notFound();
  const participants = await stockageDe().lire((d) => d.social.participantsEvenement(id));
  const moi = participants.some((item) => item.usagerId === usager.id);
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
            {participants.length} inscription{participants.length > 1 ? 's' : ''}. Aucun paiement n’est demandé.
          </p>
          <form action={actionEvenement}>
            <input type="hidden" name="evenementId" value={evenement.id} />
            <button className="btn btn--primary" type="submit" name="geste" value={moi ? 'quitter' : 'rejoindre'}>
              {moi ? 'Annuler mon inscription' : 'M’inscrire'}
            </button>
          </form>
          <h2>Signaler cet événement</h2>
          <FormulaireSignalement cibleType="evenement" cibleId={evenement.id} />
        </div>
      </section>
    </>
  );
}
