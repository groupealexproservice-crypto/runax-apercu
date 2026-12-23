import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { abonnementsPourSuivi } from '@/lib/serveur/abonnement';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant } from '@/lib/serveur/vue';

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
  const abonnements = await abonnementsPourSuivi();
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
        <div className="wrap pile">
          <p>
            <Link href="/administration">Retour au pilotage</Link>
          </p>
          {abonnements.length === 0 ? (
            <p className="callout">Aucun abonnement enregistré.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <caption>Suivi des abonnements</caption>
                <thead>
                  <tr>
                    <th scope="col">Pseudo</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Mis à jour</th>
                    <th scope="col">Client de facturation</th>
                  </tr>
                </thead>
                <tbody>
                  {abonnements.map((a) => (
                    <tr key={a.usagerId}>
                      <td>{a.pseudo}</td>
                      <td>{LIBELLES[a.statut] ?? a.statut}</td>
                      <td>{formaterJour(a.misAJourLe, 'fr')}</td>
                      <td>{a.clientConnu ? 'Connu' : 'Pas encore'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
