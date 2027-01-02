import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { GestionCompte } from '@/components/administration/GestionCompte';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Comptes',
  robots: { index: false, follow: false },
};

const AVIS: Record<string, string> = {
  'compte-supprime':
    'Compte supprimé. La suppression est inscrite au journal des décisions ; répondez à la personne et complétez le registre des demandes.',
};

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/comptes');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const { avis } = await searchParams;
  const avisTexte = typeof avis === 'string' ? AVIS[avis] : undefined;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Comptes"
        lead="Supprimer un compte à la place de la personne : enfant sous l’âge minimal, ou demande de suppression dont l’identité a été vérifiée."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Comptes' }]}
      />
      <section className="sec">
        <div className="wrap pile comptes-bureau">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-comptes" /> : null}
          <p className="small">
            <Link href="/administration/signalements">Signalements</Link> ·{' '}
            <Link href="/administration/contestations">Contestations</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link> ·{' '}
            <Link href="/administration/avis">Avis d’incident</Link>
          </p>
          <div className="comptes-bureau__grille pile">
            <div className="pile">
              <p>
                Une personne qui peut se connecter supprime elle-même son compte dans Mon espace. Cette page sert
                seulement quand ce n’est pas possible, selon la procédure des demandes de droits : la demande et son
                motif sont d’abord consignés dans le registre des demandes, tenu hors de la plateforme.
              </p>
              <p className="small">
                La suppression efface tout ce qui dépend du compte, comme une suppression faite par la personne. Elle
                est inscrite au journal des décisions au nom de l’équipe, sans motif ni texte, et réappliquée si une
                sauvegarde plus ancienne est restaurée. Aucun courriel n’est envoyé : l’adresse disparaît avec le
                compte.
              </p>
            </div>
            <GestionCompte />
          </div>
        </div>
      </section>
    </>
  );
}
