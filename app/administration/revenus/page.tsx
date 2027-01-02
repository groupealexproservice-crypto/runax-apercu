import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { formaterMontant } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { revenusPourEquipe } from '@/lib/serveur/commerce';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Revenus',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/revenus');
  if (!usager.estAdmin) notFound();
  const tableau = await revenusPourEquipe(vueDe(usager));
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Revenus"
        lead="Montants réellement enregistrés après un avis de paiement. Aucun exemple n’est affiché."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/administration', label: 'Pilotage' }, { label: 'Revenus' }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p>
            <Link href="/administration">Retour au pilotage</Link>
          </p>
          {tableau.vide ? (
            <p className="callout">Aucun revenu enregistré.</p>
          ) : (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="revenus-legende">
              <table className="table">
                <caption id="revenus-legende">Factures confirmées par un avis de paiement</caption>
                <tbody>
                  <tr>
                    <th scope="row">Factures payées</th>
                    <td>{tableau.totaux.facturesPayees}</td>
                  </tr>
                  <tr>
                    <th scope="row">Total avant taxes</th>
                    <td>{formaterMontant(tableau.totaux.htCents, 'fr')}</td>
                  </tr>
                  <tr>
                    <th scope="row">TPS</th>
                    <td>{formaterMontant(tableau.totaux.tpsCents, 'fr')}</td>
                  </tr>
                  <tr>
                    <th scope="row">TVQ</th>
                    <td>{formaterMontant(tableau.totaux.tvqCents, 'fr')}</td>
                  </tr>
                  <tr>
                    <th scope="row">Remboursements</th>
                    <td>{formaterMontant(tableau.totaux.rembourseCents, 'fr')}</td>
                  </tr>
                  <tr>
                    <th scope="row">Net taxes incluses</th>
                    <td>{formaterMontant(tableau.totaux.netTtcCents, 'fr')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
