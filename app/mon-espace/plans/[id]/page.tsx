import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlanAffiche } from '@/components/entrainement/PlanAffiche';
import { PageHero } from '@/components/ui/PageHero';
import { supprimerMonPlan } from '@/lib/actions/plans';
import { planDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Plan enregistré',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/plans/${id}`);
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title={enregistre.titre}
        lead="Plan d'exemple enregistré. Il doit être validé par un entraîneur avant usage."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/plans', label: 'Mes plans' },
          { label: 'Plan enregistré' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <PlanAffiche plan={enregistre.plan} />
          <details className="signalement">
            <summary>Supprimer ce plan</summary>
            <form action={supprimerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">Ce plan est effacé de Mon espace. Cette action est définitive.</p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  Supprimer définitivement ce plan
                </button>
              </div>
            </form>
          </details>
        </div>
      </section>
    </>
  );
}
