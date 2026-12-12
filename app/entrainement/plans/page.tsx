import type { Metadata } from 'next';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: "Créer un plan d'entraînement (exemple)",
  description:
    "Générateur de plan d'exemple en trois étapes. Chaque plan doit être validé par un entraîneur avant usage.",
  alternates: { canonical: '/entrainement/plans' },
};

export default async function Page() {
  const usager = await usagerCourant();
  return (
    <>
      <PageHero
        kicker="S'entraîner"
        title="Créer un plan (exemple)"
        lead="Trois étapes pour obtenir une structure de plan. Un plan d'exemple n'est pas un plan personnalisé : il doit être validé par un entraîneur. Si vous êtes connecté, vous pouvez le garder dans Mon espace."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/entrainement', label: "S'entraîner" },
          { label: 'Créer un plan' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <GenerateurPlan connecte={usager !== null} />
        </div>
      </section>
    </>
  );
}
