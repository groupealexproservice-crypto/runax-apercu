import type { Metadata } from 'next';
import { ActionsPaiement } from '@/components/abonnement/ActionsPaiement';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { checkoutShopify } from '@/lib/domain/checkout-shopify';
import { brouillonFactureCoaching } from '@/lib/domain/facturation-coaching';
import { paiementPret } from '@/lib/domain/paiement';
import { calculerTaxesQuebec, formaterMontant, PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAbonnement } from '@/lib/i18n/textes/abonnement';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesAbonnement[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/abonnement', langue, config.langues),
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ paiement?: string | string[] }> }) {
  const langue = await langueDeLaRequete();
  const t = textesAbonnement[langue];
  const taxes = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
  const montant = (cents: number) => formaterMontant(cents, langue);
  const pret = paiementPret(process.env);
  const shopify = checkoutShopify(process.env);
  const facture = brouillonFactureCoaching(process.env);
  const usager = pret ? await usagerCourant() : null;
  const abonnement = usager ? await abonnementDe(usager.id) : null;
  const { paiement } = await searchParams;

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      >
        <p>
          <Badge variant="confirm">{pret ? t.paiement.ouvert : t.badge}</Badge>
        </p>
      </PageHero>

      <section className="sec">
        <div className="wrap--narrow prose sections-contenu">
          <section aria-labelledby="prix-titre">
            <h2 id="prix-titre">{t.prix.titre}</h2>
            <div className="table-wrap">
              <table className="table prix-tableau">
                <caption>{t.prix.legende}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.prix.element}</th>
                    <th scope="col">{t.prix.montant}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{t.prix.ht}</th>
                    <td>{montant(taxes.htCents)}</td>
                  </tr>
                  <tr>
                    <th scope="row">{t.prix.tps}</th>
                    <td>{montant(taxes.tpsCents)}</td>
                  </tr>
                  <tr>
                    <th scope="row">{t.prix.tvq}</th>
                    <td>{montant(taxes.tvqCents)}</td>
                  </tr>
                  <tr className="prix-total">
                    <th scope="row">{t.prix.total}</th>
                    <td>{montant(taxes.ttcCents)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>{t.prix.note}</p>
          </section>

          <section aria-labelledby="facture-titre">
            <h2 id="facture-titre">{t.facture.titre}</h2>
            <p>{remplir(t.facture.fermee, { ttc: montant(facture.ttcCents) })}</p>
          </section>

          <section aria-labelledby="ce-quon-sait">
            <h2 id="ce-quon-sait">{t.nonDecide.titre}</h2>
            <ul>
              {t.nonDecide.liste.map((texte) => (
                <li key={texte}>{texte}</li>
              ))}
            </ul>
          </section>

          {paiement === 'retour' || paiement === 'annule' ? (
            <p className="callout" role="status">
              {t.paiement[paiement]}
            </p>
          ) : null}
          {abonnement ? (
            <p>
              {texteRiche(remplir(t.paiement.statut, { statut: t.paiement.statuts[abonnement.statut] }), {
                fort: (contenu) => <strong>{contenu}</strong>,
              })}
            </p>
          ) : null}
          {pret && usager ? (
            <ActionsPaiement
              afficherPaiement={!abonnement || abonnement.statut === 'aucun' || abonnement.statut === 'resilie'}
              portail={abonnement?.clientStripe != null}
              libellePayer={t.paiement.payer}
              libellePortail={t.paiement.gerer}
            />
          ) : null}
          {pret && !usager ? (
            <p>
              <Lien href="/compte/connexion?suite=/abonnement">{t.paiement.connexion}</Lien>
            </p>
          ) : null}
          {pret ? null : <p>{t.paiement.ferme}</p>}
          <section aria-labelledby="shopify-titre">
            <h2 id="shopify-titre">{t.paiement.shopifyTitre}</h2>
            <p>
              {shopify.ouvert
                ? t.paiement.shopifyPret
                : shopify.raison === 'plan-mensuel-manquant'
                  ? t.paiement.shopifyPlanManquant
                  : shopify.raison === 'panier-non-recurrent'
                    ? t.paiement.shopifyPanierNonRecurrent
                    : t.paiement.shopifyBrouillon}
            </p>
            {shopify.ouvert && shopify.url ? (
              <p>
                <a className="btn btn--primary" href={shopify.url} rel="noopener noreferrer">
                  {t.paiement.shopifyLien}
                </a>
              </p>
            ) : null}
          </section>
        </div>
      </section>
    </>
  );
}
