import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlanAffiche } from '@/components/entrainement/PlanAffiche';
import { PageHero } from '@/components/ui/PageHero';
import { dupliquerMonPlan, supprimerMonPlan } from '@/lib/actions/plans';
import { LIMITE_PLANS_PAR_COMPTE } from '@/lib/domain/plans-enregistres';
import { planDe, plansDe } from '@/lib/serveur/plans-enregistres';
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
  const nombre = (await plansDe(usager.id)).length;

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
          <div className="btn-row">
            <Link className="btn btn--primary" href={`/mon-espace/plans/${enregistre.id}/calendrier`}>
              Placer dans un calendrier
            </Link>
            <Link className="btn btn--ghost" href={`/mon-espace/plans/${enregistre.id}/modifier`}>
              Modifier les paramètres
            </Link>
          </div>
          <PlanAffiche plan={enregistre.plan} />
          {nombre < LIMITE_PLANS_PAR_COMPTE ? (
            <form action={dupliquerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">
                La copie garde le même contenu et s&apos;ajoute à vos plans. Ce plan ne change pas.
              </p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  Dupliquer ce plan
                </button>
              </div>
            </form>
          ) : (
            <p className="field__hint">
              Vous avez {LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour dupliquer celui-ci.
            </p>
          )}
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
