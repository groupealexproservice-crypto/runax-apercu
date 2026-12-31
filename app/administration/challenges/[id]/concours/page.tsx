import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  EtatDuConcours,
  ReglesDuConcours,
  TirageDeSemaine,
  ValidationsDuConcours,
} from '@/components/partenaires/FicheConcours';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { paysProposes } from '@/lib/serveur/ages';
import { concoursPourEquipe } from '@/lib/serveur/concours';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Concours d’un challenge',
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avis?: string | string[] }>;
}) {
  const { id } = await params;
  const usager = await usagerCourant();
  if (!usager) redirect(`/compte/connexion?suite=/administration/challenges/${encodeURIComponent(id)}/concours`);
  if (!usager.estAdmin) notFound();
  const fiche = await concoursPourEquipe(vueDe(usager), id);
  if (!fiche) notFound();
  const { avis } = await searchParams;
  const { campagne } = fiche;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Lots et tirages"
        lead={`${campagne.titreFr}. Un essai se lance quand vous voulez ; un tirage réel attend chaque validation.`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/challenges', label: 'Challenges' },
          { href: `/administration/challenges/${campagne.id}`, label: campagne.titreFr },
          { label: 'Lots et tirages' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile fiche-equipe fiche-bureau">
          {avis === 'ouvert' ? (
            <MessageForm
              etat={{ reussi: true, message: 'Concours ouvert. Ses lots s’affichent sur la page du challenge.' }}
              id="avis-concours"
            />
          ) : null}
          <p>
            <Link href="/administration/partenaires">Marques et lots</Link>
          </p>
          <div className="fiche-bureau__grille pile">
            <div className="pile">
              <EtatDuConcours fiche={fiche} />
              <ReglesDuConcours fiche={fiche} territoires={paysProposes('fr')} />
              {campagne.demonstration ? null : <ValidationsDuConcours fiche={fiche} />}
            </div>
            <div className="pile">
              {fiche.tirages.map((tirage) => (
                <TirageDeSemaine key={tirage.semaine} fiche={fiche} tirage={tirage} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
