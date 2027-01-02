import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { MATRICE_CONNECTEURS } from '@/lib/performance-lab/connecteurs-matrice';
import { organisationsOuvertes } from '@/lib/serveur/organisations';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Administration',
  robots: { index: false, follow: false },
};

const LIENS = [
  { href: '/administration/indicateurs', label: 'Indicateurs' },
  { href: '/administration/valorisation', label: 'Valorisation interne' },
  { href: '/administration/abonnements', label: 'Abonnements' },
  { href: '/administration/revenus', label: 'Revenus' },
  { href: '/administration/clients', label: 'Clients du coaching' },
  { href: '/administration/messages', label: 'Messages Athlète ↔ Coach' },
  { href: '/administration/coachs', label: 'Coachs et affectations' },
  { href: '/administration/challenges', label: 'Challenges collectifs' },
  { href: '/administration/stages', label: 'Stages' },
  { href: '/administration/partenaires', label: 'Partenaires' },
  { href: '/administration/receptions', label: 'Messages des connecteurs' },
  { href: '/administration/signalements', label: 'Signalements' },
  { href: '/administration/comptes', label: 'Comptes' },
  { href: '/administration/journal', label: 'Journal des décisions' },
  { href: '/administration/avis', label: 'Avis d’incident' },
];
/** Montré seulement quand l'espace est ouvert (docs/organisations.md) : fermé, sa page répond 404. */
const ORGANISATIONS = { href: '/administration/organisations', label: 'Organisations' };

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration');
  if (!usager.estAdmin) notFound();
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Pilotage"
        lead="Comptes, coaching, abonnements et modération. Réservé à l’équipe."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Pilotage' }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <article className="card pile">
            <h2>État réel des services</h2>
            <p>
              {config.paymentsEnabled
                ? 'Le paiement Stripe du coaching est ouvert. Les montants restent ceux déjà enregistrés.'
                : 'Le paiement Stripe du coaching est coupé. Le checkout Shopify reste fermé tant que le produit de coaching est en brouillon. Aucune carte n’est demandée, et aucun revenu n’est inventé.'}
            </p>
            <p>
              Connecteurs de montres encore non connectés :{' '}
              {MATRICE_CONNECTEURS.filter((ligne) => ligne.etatProduit === 'non_connecte')
                .map((ligne) => ligne.id)
                .join(', ')}
              . L’import de fichier reste la voie disponible.
            </p>
            <p className="small">
              Les indicateurs comptent des faits déjà mesurés. L’administration commerciale complète attend le paiement
              réel.
            </p>
          </article>
          <ul className="bande-espaces">
            {[...LIENS, ...(organisationsOuvertes() ? [ORGANISATIONS] : [])].map((lien) => (
              <li key={lien.href}>
                <article className="card">
                  <h2>
                    <Link href={lien.href}>{lien.label}</Link>
                  </h2>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
