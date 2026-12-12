import type { Metadata } from 'next';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: "Créer un plan d'entraînement (exemple)",
  description:
    "Générateur de plan d'exemple en quatre étapes. Chaque plan doit être validé par un entraîneur avant usage.",
  alternates: { canonical: '/entrainement/plans' },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="S'entraîner"
        title="Créer un plan (exemple)"
        lead="Quatre étapes pour obtenir une structure de plan. Un plan d'exemple n'est pas un plan personnalisé : il doit être validé par un entraîneur."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/entrainement', label: "S'entraîner" },
          { label: 'Créer un plan' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <GenerateurPlan />
        </div>
      </section>
    </>
  );
}
