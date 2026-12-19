import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { LIMITE_PLANS_PAR_COMPTE } from '@/lib/domain/plans-enregistres';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mes plans enregistrés',
  robots: { index: false, follow: false },
};

const FORMAT_DATE = new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeZone: 'America/Montreal' });

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/plans');
  const plans = await plansDe(usager.id);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Mes plans enregistrés"
        lead="Des plans d'exemple que vous avez gardés. Aucun n'est validé par un entraîneur."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Mes plans' }]}
      />
      <section className="sec">
        <div className="wrap">
          {plans.length === 0 ? (
            <p>Aucun plan enregistré pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {plans.map((enregistre) => (
                <li key={enregistre.id}>
                  <article className="carte-sortie">
                    <h2>
                      <Link href={`/mon-espace/plans/${enregistre.id}`}>{enregistre.titre}</Link>
                    </h2>
                    <p className="small">
                      Enregistré le {FORMAT_DATE.format(new Date(enregistre.creeLe))} · exemple, non validé par un
                      entraîneur
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          )}
          <p className="small">
            {plans.length} plan(s) sur {LIMITE_PLANS_PAR_COMPTE} possibles.
          </p>
          <div className="btn-row">
            <Link className="btn btn--primary" href="/entrainement/plans">
              Créer un plan d’exemple
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace">
              Retour à Mon espace
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
