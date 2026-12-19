import type { Metadata } from 'next';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { calculerTaxesQuebec, formaterMontant, PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAbonnement } from '@/lib/i18n/textes/abonnement';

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

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesAbonnement[langue];
  const taxes = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
  const montant = (cents: number) => formaterMontant(cents, langue);

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: t.metaTitre }]}
      >
        <p>
          <Badge variant="confirm">{t.badge}</Badge>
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

          <p>
            <span className="btn btn--primary" aria-disabled="true">
              {t.bouton}
            </span>
          </p>
        </div>
      </section>
    </>
  );
}
