import type { Metadata } from 'next';
import { ComparateurOffres } from '@/components/abonnement/ComparateurOffres';
import { ActionsPaiement } from '@/components/abonnement/ActionsPaiement';
import { PageHero } from '@/components/ui/PageHero';
import { offreCoaching } from '@/lib/domain/offre-coaching';
import { formaterMontant } from '@/lib/domain/taxes';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesGestionAbonnement } from '@/lib/i18n/textes/gestion-abonnement';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { facturesDe, forfaitDe } from '@/lib/serveur/commerce';
import { exigerUsager } from '@/lib/serveur/vue';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return { title: textesGestionAbonnement[langue].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ paiement?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/abonnement');
  const langue = await langueDeLaRequete();
  const t = textesGestionAbonnement[langue];
  const offre = offreCoaching(process.env);
  const [abonnement, forfait, factures] = await Promise.all([
    abonnementDe(usager.id),
    forfaitDe(usager.id),
    facturesDe(usager.id),
  ]);
  const { paiement } = await searchParams;
  const pret = offre.stripeOuvert;

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p>
            {t.actuel} : {forfait}
            {abonnement ? ` · ${abonnement.statut}` : ''}
          </p>
          <ComparateurOffres langue={langue} forfaitActuel={forfait} />
          {paiement === 'retour' || paiement === 'annule' ? (
            <p className="callout" role="status">
              {t[paiement]}
            </p>
          ) : null}
          {pret ? (
            <ActionsPaiement
              afficherPaiement={!abonnement || abonnement.statut === 'aucun' || abonnement.statut === 'resilie'}
              portail={abonnement?.clientStripe != null}
              libellePayer={t.choisir}
              libellePortail={t.gerer}
            />
          ) : (
            <p>{t.paiementFerme}</p>
          )}
          <section aria-labelledby="factures-titre">
            <h2 id="factures-titre">{t.factures}</h2>
            {factures.length === 0 ? (
              <p className="callout">{t.aucuneFacture}</p>
            ) : (
              <ul>
                {factures.map((facture) => (
                  <li key={facture.id}>
                    {facture.forfait} · {facture.statut} · {formaterMontant(facture.ttcCents, langue)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
    </>
  );
}
