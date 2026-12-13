import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireMotDePasseOublie } from '@/components/compte/FormulaireMotDePasseOublie';
import { PageHero } from '@/components/ui/PageHero';

export const metadata: Metadata = {
  title: 'Mot de passe oublié',
  description: 'Recevoir un lien pour choisir un nouveau mot de passe RUNAX.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Mot de passe oublié"
        lead="Entrez l’adresse de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/compte/connexion', label: 'Se connecter' },
          { label: 'Mot de passe oublié' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <FormulaireMotDePasseOublie />
          <p className="small">
            Le lien sert une seule fois et reste valable 60 minutes.{' '}
            <Link href="/compte/connexion">Retour à la connexion</Link>
          </p>
        </div>
      </section>
    </>
  );
}
