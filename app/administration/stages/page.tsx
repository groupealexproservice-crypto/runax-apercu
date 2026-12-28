import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Tableau } from '@/components/campagnes/FicheEquipe';
import { etatPourEquipe } from '@/components/stages/FicheEquipe';
import { periodeDuStage } from '@/components/stages/libelles';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { stagesPourEquipe } from '@/lib/serveur/stages';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = { title: 'Stages', robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/stages');
  if (!usager.estAdmin) notFound();
  const { avis } = await searchParams;
  const stages = await stagesPourEquipe(vueDe(usager));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Stages"
        lead="Un brouillon ne se voit qu’ici. Publié, un stage reçoit des demandes d’intérêt : ni prix, ni paiement, ni place réservée."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/administration', label: 'Pilotage' }, { label: 'Stages' }]}
      />
      <section className="sec">
        <div className="wrap pile">
          {avis === 'supprime' ? (
            <MessageForm etat={{ reussi: true, message: 'Brouillon supprimé.' }} id="avis-stage" />
          ) : null}
          <div className="btn-row">
            <Link className="btn btn--primary" href="/administration/stages/nouveau">
              Écrire un stage
            </Link>
          </div>
          {stages.length === 0 ? (
            <p className="callout">
              Aucun stage pour l’instant : la page publique le dit. N’écrivez ici qu’un stage réel, avec son lieu, son
              encadrement et ses conditions vérifiés.
            </p>
          ) : (
            <Tableau
              id="stages-legende"
              legende="Du plus récent au plus ancien"
              colonnes={['Stage', 'État', 'Dates', 'Demandes']}
            >
              {stages.map((stage) => (
                <tr key={stage.id}>
                  <th scope="row">
                    <Link href={`/administration/stages/${stage.id}`}>{stage.titreFr}</Link>
                  </th>
                  <td>{etatPourEquipe(stage)}</td>
                  <td>{periodeDuStage(stage, 'fr')}</td>
                  <td>{formaterEntier(stage.demandes, 'fr')}</td>
                </tr>
              ))}
            </Tableau>
          )}
        </div>
      </section>
    </>
  );
}
