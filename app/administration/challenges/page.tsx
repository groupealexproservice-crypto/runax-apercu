import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { BoutonPilote } from '@/components/campagnes/FormulairesEquipe';
import { etatPourEquipe, periodeEnClair } from '@/components/campagnes/libelles';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { campagnesPourEquipe } from '@/lib/serveur/campagnes';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Challenges collectifs',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/challenges');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();
  const { avis } = await searchParams;
  const challenges = await campagnesPourEquipe(vueDe(usager));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Challenges collectifs"
        lead="Un total commun, ouvert à tous les membres. Un brouillon ne se voit qu’ici, jusqu’à sa publication."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Challenges' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile challenges-bureau">
          {avis === 'supprime' ? (
            <MessageForm etat={{ reussi: true, message: 'Brouillon supprimé.' }} id="avis-challenge" />
          ) : null}
          <div className="challenges-bureau__grille pile">
            <div className="btn-row">
              <Link className="btn btn--primary" href="/administration/challenges/nouveau">
                Préparer un challenge
              </Link>
              <BoutonPilote />
            </div>
            {challenges.length === 0 ? (
              <p className="callout">
                Aucun challenge collectif pour l’instant. Le pilote de Montréal prépare un brouillon : quatre semaines,
                2 000 km, textes proposés dans les deux langues.
              </p>
            ) : (
              <Tableau
                id="challenges-legende"
                legende="Du plus récent au plus ancien"
                colonnes={['Challenge', 'État', 'Dates', 'Participants', 'Total']}
              >
                {challenges.map((challenge) => (
                  <tr key={challenge.id}>
                    <th scope="row">
                      <Link href={`/administration/challenges/${challenge.id}`}>{challenge.titreFr}</Link>
                      {challenge.demonstration ? ' (démonstration)' : null}
                    </th>
                    <td>{etatPourEquipe(challenge)}</td>
                    <td>{periodeEnClair(challenge, 'fr')}</td>
                    <td>{formaterEntier(challenge.participants, 'fr')}</td>
                    <td>{formaterKm(challenge.metres, 'fr')} km</td>
                  </tr>
                ))}
              </Tableau>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
