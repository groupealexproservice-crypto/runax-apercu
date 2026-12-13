import type { Metadata } from 'next';
import { FormulaireVerification } from '@/components/compte/FormulaireVerification';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: 'Confirmer mon adresse',
  description: 'Confirmer l’adresse courriel d’un compte RUNAX.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Confirmer mon adresse courriel"
        lead="Une adresse confirmée permet de partager vos sorties et de commenter dans la communauté."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Confirmer mon adresse' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <noscript>
            <p className="form-status form-status--error">
              Cette page a besoin de JavaScript pour lire le lien reçu sans l’envoyer au serveur.
            </p>
          </noscript>
          <FormulaireVerification />
        </div>
      </section>
    </>
  );
}
