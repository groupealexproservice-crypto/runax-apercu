import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormulaireInscription } from '@/components/compte/FormulaireInscription';
import { PageHero } from '@/components/ui/PageHero';
import { paysProposes } from '@/lib/serveur/ages';
import { usagerConnecte } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Créer un compte membre RUNAX : journal de sorties privé, profil et communauté.',
  robots: { index: false, follow: false },
};

export default async function Page() {
  if (await usagerConnecte()) redirect('/mon-espace');
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Créer mon compte"
        lead="Un journal personnel de vos sorties, un profil et la communauté. Tout est privé par défaut."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute', label: 'Communauté' },
          { label: 'Créer un compte' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <FormulaireInscription pays={paysProposes()} />
          <p className="small">
            Déjà membre ? <Link href="/compte/connexion">Se connecter</Link>
          </p>
          <p className="fine">
            Vous choisissez ce que vous partagez, sortie par sortie. Le détail est dans la{' '}
            <Link href="/legal/confidentialite">politique de confidentialité</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
