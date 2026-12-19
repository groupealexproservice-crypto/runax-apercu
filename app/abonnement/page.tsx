import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionsPaiement } from '@/components/abonnement/ActionsPaiement';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { paiementPret } from '@/lib/domain/paiement';
import { calculerTaxesQuebec, formaterMontant, PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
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
  const usager = pret ? await usagerCourant() : null;
  const abonnement = usager ? await abonnementDe(usager.id) : null;
  const { paiement } = await searchParams;
  const retour = paiement === 'retour';
  const annule = paiement === 'annule';
  const anglais = langue === 'en';

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      >
        <p>
          <Badge variant="confirm">{pret ? (anglais ? 'Payment open' : 'Paiement ouvert') : t.badge}</Badge>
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

          <section aria-labelledby="ce-quon-sait">
            <h2 id="ce-quon-sait">{t.nonDecide.titre}</h2>
            <ul>
              {t.nonDecide.liste.map((texte) => (
                <li key={texte}>{texte}</li>
              ))}
            </ul>
          </section>

          {retour ? (
            <p className="callout" role="status">
              {anglais
                ? 'Stripe sent you back. The coaching status appears here once the payment notice is received. No charge is confirmed on this page alone.'
                : 'Stripe vous a renvoyé ici. Le statut du coaching s’affiche lorsque l’avis de paiement est reçu. Cette page seule ne confirme aucun débit.'}
            </p>
          ) : null}
          {annule ? (
            <p className="callout" role="status">
              {anglais
                ? 'The payment page was closed. Nothing was charged.'
                : 'La page de paiement a été fermée. Rien n’a été débité.'}
            </p>
          ) : null}
          {abonnement ? (
            <p>
              {anglais ? 'Current status' : 'Statut actuel'} : <strong>{abonnement.statut}</strong>
            </p>
          ) : null}
          {pret && usager ? (
            <ActionsPaiement
              afficherPaiement={!abonnement || abonnement.statut === 'aucun' || abonnement.statut === 'resilie'}
              portail={abonnement?.clientStripe != null}
              libellePayer={anglais ? 'Continue to secure payment' : 'Continuer vers le paiement sécurisé'}
              libellePortail={anglais ? 'Manage or cancel the subscription' : 'Gérer ou annuler l’abonnement'}
            />
          ) : null}
          {pret && !usager ? (
            <p>
              <Link href="/compte/connexion?suite=/abonnement">
                {anglais ? 'Sign in to continue to payment' : 'Connectez-vous pour continuer vers le paiement'}
              </Link>
            </p>
          ) : null}
          {!pret ? (
            <p>
              {anglais
                ? 'Payment is not open on this preview. No card is requested.'
                : 'Le paiement n’est pas ouvert sur cet aperçu. Aucune carte n’est demandée.'}
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
