import type { Metadata } from 'next';
import { FormulaireReinitialisation } from '@/components/compte/FormulaireReinitialisation';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  description: 'Choisir un nouveau mot de passe RUNAX depuis le lien reçu par courriel.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Choisir un nouveau mot de passe"
        lead="Ce lien vient du courriel que vous avez demandé. Il sert une seule fois."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Nouveau mot de passe' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <noscript>
            <p className="form-status form-status--error">
              Cette page a besoin de JavaScript pour lire le lien reçu sans l’envoyer au serveur.
            </p>
          </noscript>
          <FormulaireReinitialisation />
        </div>
      </section>
    </>
  );
}
