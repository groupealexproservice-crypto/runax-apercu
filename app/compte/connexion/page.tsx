import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormulaireConnexion } from '@/components/compte/FormulaireConnexion';
import { PageHero } from '@/components/ui/PageHero';
import { suiteSure } from '@/lib/domain/comptes';
import { usagerConnecte } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Se connecter',
  description: 'Connexion au compte membre RUNAX.',
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ suite?: string | string[]; reinitialise?: string | string[]; retabli?: string | string[] }>;
}) {
  const { suite, reinitialise, retabli } = await searchParams;
  const destination = suiteSure(typeof suite === 'string' ? suite : '');
  if (await usagerConnecte()) redirect(destination);
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="Se connecter"
        lead="Accédez à votre journal, à votre profil et à la communauté."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Se connecter' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {reinitialise === '1' ? (
            <p className="form-status form-status--ok" role="status">
              Mot de passe enregistré. Toutes vos sessions ont été fermées : connectez-vous avec le nouveau mot de
              passe.
            </p>
          ) : null}
          {retabli === '1' ? (
            <p className="form-status form-status--ok" role="status">
              Adresse rétablie et mot de passe enregistré. Toutes les sessions du compte ont été fermées :
              connectez-vous avec l’adresse qui a reçu le lien et le nouveau mot de passe.
            </p>
          ) : null}
          <FormulaireConnexion suite={destination} />
          <p className="small">
            <Link href="/compte/mot-de-passe-oublie">Mot de passe oublié ?</Link>
          </p>
          <p className="small">
            Pas encore de compte ? <Link href="/compte/inscription">Créer mon compte</Link>
          </p>
        </div>
      </section>
    </>
  );
}
