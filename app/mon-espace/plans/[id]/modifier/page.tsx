import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';
import { planDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Modifier le plan',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/plans/${id}/modifier`);
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Modifier le plan"
        lead="Les paramètres changent et le plan est régénéré à partir d'eux. Le plan reste un exemple, à valider par un entraîneur."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/plans', label: 'Mes plans' },
          { href: `/mon-espace/plans/${enregistre.id}`, label: 'Plan enregistré' },
          { label: 'Modifier' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <GenerateurPlan connecte modification={{ planId: enregistre.id, parametres: enregistre.plan.parametres }} />
        </div>
      </section>
    </>
  );
}
