import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import {
  AccesDeMarque,
  AccordDeMarque,
  ChallengesDeMarque,
  FicheDeMarque,
  PartenariatDeMarque,
} from '@/components/partenaires/FicheMarque';
import { ETAT_MARQUE } from '@/components/partenaires/libelles';
import { Badge } from '@/components/ui/Badge';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { marquePourEquipe } from '@/lib/serveur/partenaires';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Fiche d’un partenaire',
  robots: { index: false, follow: false },
};

/** Ce qui vient de changer, après un geste qui rouvre la fiche (lib/actions/partenaires-equipe.ts). */
const AVIS: Readonly<Record<string, string>> = {
  creee: 'Fiche créée. Notez l’accord dès qu’il est signé.',
  accord: 'Accord noté.',
  termine: 'Accord terminé : la marque a quitté les pages publiques et ses accès sont fermés.',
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
  if (!usager) redirect(`/compte/connexion?suite=/administration/partenaires/${encodeURIComponent(id)}`);
  if (!usager.estAdmin) notFound();
  const marque = await marquePourEquipe(vueDe(usager), id);
  if (!marque) notFound();
  const { avis } = await searchParams;
  const message = typeof avis === 'string' ? AVIS[avis] : undefined;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title={marque.nom}
        lead={`${ETAT_MARQUE[marque.statut]}.`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/partenaires', label: 'Partenaires' },
          { label: marque.nom },
        ]}
      >
        {marque.demonstration ? (
          <p>
            <Badge variant="example">Exemple</Badge> Marque d’exemple : elle n’existe pas, et ne va qu’avec un challenge
            d’exemple.
          </p>
        ) : null}
      </PageHero>
      <section className="sec">
        <div className="wrap pile fiche-equipe fiche-bureau">
          {message ? <MessageForm etat={{ reussi: true, message }} id="avis-partenaire" /> : null}
          <div className="fiche-bureau__grille pile">
            <div className="pile">
              <AccordDeMarque marque={marque} />
              <AccesDeMarque marque={marque} />
            </div>
            <div className="pile">
              <ChallengesDeMarque marque={marque} />
              {marque.partenariats.map((partenariat) => (
                <PartenariatDeMarque key={partenariat.id} marque={marque} partenariat={partenariat} />
              ))}
              <FicheDeMarque marque={marque} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
