import type { Metadata } from 'next';
import { FormulaireRetablissementAdresse } from '@/components/compte/FormulaireRetablissementAdresse';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: 'Rétablir mon adresse',
  description: 'Rétablir l’ancienne adresse courriel d’un compte RUNAX après un changement qui n’était pas le vôtre.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Ce n’était pas moi : rétablir mon adresse"
        lead="Ce lien vient de l’avis envoyé à votre ancienne adresse après un changement. Il sert une seule fois."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Rétablir mon adresse' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <noscript>
            <p className="form-status form-status--error">
              Cette page a besoin de JavaScript pour lire le lien reçu sans l’envoyer au serveur.
            </p>
          </noscript>
          <FormulaireRetablissementAdresse />
        </div>
      </section>
    </>
  );
}
