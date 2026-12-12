import type { Metadata } from 'next';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { calculerTaxesQuebec, formaterMontant, PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';

export const metadata: Metadata = {
  title: 'Abonnement',
  description: "Abonnement RUNAX à 35 $ CA HT par mois, taxes du Québec en sus. Le paiement n'est pas encore activé.",
  alternates: { canonical: '/abonnement' },
};

export default function Page() {
  const taxes = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);

  return (
    <>
      <PageHero
        kicker="RUNAX · Abonnement"
        title="Abonnement RUNAX"
        lead="Un seul abonnement mensuel. Le paiement n'est pas encore en service : le site ne prend aucune commande."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Abonnement' }]}
      >
        <p>
          <Badge variant="confirm">Paiement non activé</Badge>
        </p>
      </PageHero>

      <section className="sec">
        <div className="wrap--narrow prose sections-contenu">
          <section aria-labelledby="prix-titre">
            <h2 id="prix-titre">Prix pour le Québec</h2>
            <div className="table-wrap">
              <table className="table prix-tableau">
                <caption>Détail du prix mensuel</caption>
                <thead>
                  <tr>
                    <th scope="col">Élément</th>
                    <th scope="col">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Abonnement mensuel, avant taxes</th>
                    <td>{formaterMontant(taxes.htCents)}</td>
                  </tr>
                  <tr>
                    <th scope="row">TPS (5 %)</th>
                    <td>{formaterMontant(taxes.tpsCents)}</td>
                  </tr>
                  <tr>
                    <th scope="row">TVQ (9,975 %), calculée sur le prix avant taxes</th>
                    <td>{formaterMontant(taxes.tvqCents)}</td>
                  </tr>
                  <tr className="prix-total">
                    <th scope="row">Total par mois, taxes incluses</th>
                    <td>{formaterMontant(taxes.ttcCents)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              Montants calculés pour le Québec. Les autres provinces seront précisées avant l&apos;ouverture des
              paiements.
            </p>
          </section>

          <section aria-labelledby="ce-quon-sait">
            <h2 id="ce-quon-sait">Ce qui n&apos;est pas encore décidé</h2>
            <ul>
              <li>Le contenu détaillé inclus dans l&apos;abonnement sera précisé avant l&apos;ouverture.</li>
              <li>Les conditions de résiliation seront publiées avec les conditions d&apos;utilisation.</li>
              <li>Le mode de paiement n&apos;est pas activé : aucune carte n&apos;est demandée.</li>
            </ul>
          </section>

          <p>
            <span className="btn btn--primary" aria-disabled="true">
              Bientôt disponible
            </span>
          </p>
        </div>
      </section>
    </>
  );
}
