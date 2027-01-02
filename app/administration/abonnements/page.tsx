import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { abonnementsPourSuivi } from '@/lib/serveur/abonnement';
import { cycleDepuisStatut } from '@/lib/domain/droits-coaching';
import { brouillonFactureCoaching } from '@/lib/domain/facturation-coaching';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { formaterMontant } from '@/lib/domain/taxes';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Abonnements',
  robots: { index: false, follow: false },
};

const LIBELLES: Record<string, string> = {
  aucun: 'Aucun',
  incomplet: 'Incomplet',
  actif: 'Actif',
  impaye: 'Impayé',
  resilie: 'Résilié',
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/abonnements');
  if (!usager.estAdmin) notFound();
  const abonnements = await abonnementsPourSuivi(vueDe(usager));
  const offre = offreCoaching(process.env);
  const facture = brouillonFactureCoaching(process.env);
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Abonnements"
        lead="Statuts du coaching humain. Aucun numéro de carte ni identifiant Stripe n’est affiché."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Abonnements' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile registre-bureau">
          <p>
            <Link href="/administration">Retour au pilotage</Link>
          </p>
          <div className="registre-bureau__grille pile">
            <div className="callout">
              <p>
                Offre : coaching humain, {formaterMontant(offre.prixHtCents, 'fr')} CA par mois avant taxes,{' '}
                {formaterMontant(offre.taxesQuebec.ttcCents, 'fr')} taxes du Québec incluses.
              </p>
              <p>
                Stripe : {offre.stripeOuvert ? 'ouvert' : 'coupé'}. Checkout Shopify :{' '}
                {offre.shopify.ouvert ? 'ouvert' : `fermé (${offre.shopify.raison})`}. Aucun encaissement n’est possible
                tant que ces deux canaux restent fermés.
              </p>
              <p>
                Facture : {facture.statut}, aucun numéro, {formaterMontant(facture.ttcCents, 'fr')} TTC Québec. Rien
                n’est encaissé.
              </p>
            </div>
            <div className="registre-bureau__tableau">
              {abonnements.length === 0 ? (
                <p className="callout">Aucun abonnement enregistré.</p>
              ) : (
                <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="abonnements-legende">
                  <table className="table">
                    <caption id="abonnements-legende">Suivi des abonnements</caption>
                    <thead>
                      <tr>
                        <th scope="col">Pseudo</th>
                        <th scope="col">Statut</th>
                        <th scope="col">Cycle</th>
                        <th scope="col">Mis à jour</th>
                        <th scope="col">Client de facturation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {abonnements.map((a) => (
                        <tr key={a.usagerId}>
                          <td>{a.pseudo}</td>
                          <td>{LIBELLES[a.statut] ?? a.statut}</td>
                          <td>{cycleDepuisStatut(a.statut)}</td>
                          <td>{formaterJour(a.misAJourLe, 'fr')}</td>
                          <td>{a.clientConnu ? 'Connu' : 'Pas encore'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
