import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { brouillonFactureCoaching } from '@/lib/domain/facturation-coaching';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { formaterMontant } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { clientsCoachingPourEquipe } from '@/lib/serveur/clients-coaching';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Clients du coaching',
  robots: { index: false, follow: false },
};

const CYCLES: Record<string, string> = {
  aucun: 'Aucun',
  'en-cours': 'En cours',
  'a-jour': 'À jour',
  impaye: 'Impayé',
  resilie: 'Résilié',
};

const SUIVIS: Record<string, string> = {
  aucun: 'Aucun',
  propose: 'Proposition',
  actif: 'Actif',
  termine: 'Terminé',
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/clients');
  if (!usager.estAdmin) notFound();
  const clients = await clientsCoachingPourEquipe(vueDe(usager));
  const offre = offreCoaching(process.env);
  const facture = brouillonFactureCoaching(process.env);
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Clients du coaching"
        lead="Registre fermé : pseudo, cycle et suivi. Aucun courriel, aucun numéro de carte, aucun encaissement."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Clients du coaching' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile registre-bureau">
          <p>
            <Link href="/administration">Retour au pilotage</Link>
            {' · '}
            <Link href="/administration/abonnements">Abonnements</Link>
          </p>
          <div className="registre-bureau__grille pile">
            <div className="callout">
              <p>
                Offre : coaching humain, {formaterMontant(offre.prixHtCents, 'fr')} CA par mois avant taxes,{' '}
                {formaterMontant(offre.taxesQuebec.ttcCents, 'fr')} taxes du Québec incluses.
              </p>
              <p>
                Stripe : {offre.stripeOuvert ? 'ouvert' : 'coupé'}. Checkout Shopify :{' '}
                {offre.shopify.ouvert ? 'ouvert' : `fermé (${offre.shopify.raison})`}. Aucun client n’est facturé tant
                que ces canaux restent fermés.
              </p>
              <p>
                Facture : {facture.statut}, aucun numéro, {formaterMontant(facture.ttcCents, 'fr')} TTC Québec. Rien
                n’est encaissé.
              </p>
            </div>
            <div className="registre-bureau__tableau">
              {clients.length === 0 ? (
                <p className="callout">Aucun compte enregistré.</p>
              ) : (
                <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="clients-legende">
                  <table className="table">
                    <caption id="clients-legende">Clients du coaching, paiements fermés</caption>
                    <thead>
                      <tr>
                        <th scope="col">Pseudo</th>
                        <th scope="col">Cycle</th>
                        <th scope="col">Suivi</th>
                        <th scope="col">Facture</th>
                        <th scope="col">Encaissé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clients.map((client) => (
                        <tr key={client.usagerId}>
                          <td>{client.pseudo}</td>
                          <td>{CYCLES[client.cycle] ?? client.cycle}</td>
                          <td>{SUIVIS[client.suivi] ?? client.suivi}</td>
                          <td>{client.facture}</td>
                          <td>{client.encaisse ? 'Oui' : 'Non'}</td>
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
