import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { Demandes, FormulaireMarque } from '@/components/partenaires/FormulairesMarque';
import { ETAT_MARQUE } from '@/components/partenaires/libelles';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { intlLocale } from '@/lib/i18n/locales';
import { marquesPourEquipe } from '@/lib/serveur/partenaires';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Partenaires',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/partenaires');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();
  const { marques, demandes } = await marquesPourEquipe(vueDe(usager));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Partenaires"
        lead="Les marques qui soutiennent un challenge, et celles qui aimeraient le faire. Rien ne s’affiche au public avant un accord signé."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Partenaires' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile fiche-equipe partenaires-bureau">
          <div className="partenaires-bureau__grille pile">
            <section aria-labelledby="marques-titre">
              <h2 id="marques-titre">Marques</h2>
              {marques.length === 0 ? (
                <p className="callout">Aucune marque pour l’instant.</p>
              ) : (
                <Tableau
                  id="marques-legende"
                  legende="Dans l’ordre où leur fiche a été créée"
                  colonnes={['Marque', 'Accord', 'Challenges', 'Accès ouverts']}
                >
                  {marques.map((marque) => (
                    <tr key={marque.id}>
                      <th scope="row">
                        <Link href={`/administration/partenaires/${marque.id}`}>{marque.nom}</Link>
                        {marque.demonstration ? ' (exemple)' : null}
                      </th>
                      <td>{ETAT_MARQUE[marque.statut]}</td>
                      <td>{marque.challenges.length === 0 ? 'Aucun' : marque.challenges.join(', ')}</td>
                      <td>{formaterEntier(marque.acces, 'fr')}</td>
                    </tr>
                  ))}
                </Tableau>
              )}
            </section>
            <section aria-labelledby="demandes-titre">
              <h2 id="demandes-titre">Demandes reçues</h2>
              <p>
                Elles viennent de la <Link href="/partenaires">page Partenaires</Link>. Répondez depuis votre messagerie
                : le site n’écrit à personne. Une demande s’efface d’elle-même après 12 mois.
              </p>
              <Demandes
                demandes={demandes.map((demande) => ({
                  id: demande.id,
                  entreprise: demande.entreprise,
                  nom: demande.nom,
                  courriel: demande.courriel,
                  message: demande.message,
                  lang: intlLocale[demande.langue],
                  ligne: demande.traiteeLe
                    ? `Traitée le ${formaterJour(demande.traiteeLe, 'fr')}.`
                    : `Reçue le ${formaterJour(demande.recueLe, 'fr')}. Répondre en ${demande.langue === 'en' ? 'anglais' : 'français'}.`,
                  traitee: demande.statut === 'traitee',
                }))}
              />
            </section>
          </div>
          <section aria-labelledby="nouvelle-titre">
            <h2 id="nouvelle-titre">Nouvelle marque</h2>
            <p>Sa fiche reste entre vous jusqu’à l’accord signé.</p>
            <FormulaireMarque />
          </section>
        </div>
      </section>
    </>
  );
}
