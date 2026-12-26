import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Administration',
  robots: { index: false, follow: false },
};

const LIENS = [
  { href: '/administration/indicateurs', label: 'Indicateurs' },
  { href: '/administration/valorisation', label: 'Valorisation interne' },
  { href: '/administration/abonnements', label: 'Abonnements' },
  { href: '/administration/messages', label: 'Messages Athlète ↔ Coach' },
  { href: '/administration/coachs', label: 'Coachs et affectations' },
  { href: '/administration/challenges', label: 'Challenges collectifs' },
  { href: '/administration/partenaires', label: 'Partenaires' },
  { href: '/administration/receptions', label: 'Messages des connecteurs' },
  { href: '/administration/signalements', label: 'Signalements' },
  { href: '/administration/comptes', label: 'Comptes' },
  { href: '/administration/journal', label: 'Journal des décisions' },
  { href: '/administration/avis', label: 'Avis d’incident' },
];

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
          <ul className="bande-espaces">
            {LIENS.map((lien) => (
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
