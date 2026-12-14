import type { Metadata } from 'next';
import { FormulaireNouvelleAdresse } from '@/components/compte/FormulaireNouvelleAdresse';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: 'Confirmer ma nouvelle adresse',
  description: 'Confirmer la nouvelle adresse courriel d’un compte RUNAX.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Confirmer ma nouvelle adresse courriel"
        lead="Une fois confirmée, la nouvelle adresse sert à vous connecter et à recevoir les courriels RUNAX. L’ancienne reçoit un avis."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Confirmer ma nouvelle adresse' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <noscript>
            <p className="form-status form-status--error">
              Cette page a besoin de JavaScript pour lire le lien reçu sans l’envoyer au serveur.
            </p>
          </noscript>
          <FormulaireNouvelleAdresse />
        </div>
      </section>
    </>
  );
}
