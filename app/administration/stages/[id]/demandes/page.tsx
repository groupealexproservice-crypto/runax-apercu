import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { NoteDeContact } from '@/components/stages/FormulairesEquipe';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { demandesDuStage } from '@/lib/serveur/stages';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = { title: 'Demandes d’intérêt', robots: { index: false, follow: false } };

/** Personnes qui ont signalé leur intérêt. Chaque ouverture de cette page est inscrite au journal de l'équipe. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await usagerCourant();
  if (!usager) redirect(`/compte/connexion?suite=/administration/stages/${encodeURIComponent(id)}/demandes`);
  if (!usager.estAdmin) notFound();
  const lu = await demandesDuStage(vueDe(usager), id);
  if (!lu) notFound();

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Demandes d’intérêt"
        lead={lu.titreFr}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/stages', label: 'Stages' },
          { href: `/administration/stages/${id}`, label: lu.titreFr },
          { label: 'Demandes' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p className="callout">
            Ces adresses servent à écrire au sujet de ce stage, et à rien d’autre. Cette lecture est inscrite au
            journal.
          </p>
          {lu.demandes.length === 0 ? (
            <p>Aucune demande.</p>
          ) : (
            <Tableau
              id="demandes-legende"
              legende="De la plus ancienne à la plus récente"
              colonnes={['Personne', 'Adresse courriel', 'Langue', 'Demande', 'Stage relu', 'Contact']}
            >
              {lu.demandes.map((demande) => (
                <tr key={demande.usagerId}>
                  <th scope="row">{demande.pseudo}</th>
                  <td>
                    <a href={`mailto:${demande.courriel}`}>{demande.courriel}</a>
                  </td>
                  <td>{demande.langue === 'fr' ? 'Français' : 'Anglais'}</td>
                  <td>{formaterDateHeure(demande.creeLe, 'fr')}</td>
                  <td>{demande.aJour ? 'Oui' : 'Pas depuis le dernier changement'}</td>
                  <td>
                    <NoteDeContact
                      stageId={id}
                      usagerId={demande.usagerId}
                      pseudo={demande.pseudo}
                      ecritLe={demande.contacteLe && formaterDateHeure(demande.contacteLe, 'fr')}
                    />
                  </td>
                </tr>
              ))}
            </Tableau>
          )}
        </div>
      </section>
    </>
  );
}
