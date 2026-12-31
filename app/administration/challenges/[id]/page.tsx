import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  PublicationChallenge,
  ReglementEquipe,
  SemainesEquipe,
  SuiviChallenge,
  TextesEquipe,
} from '@/components/campagnes/FicheEquipe';
import { GesteChallenge } from '@/components/campagnes/FormulairesEquipe';
import { etatPourEquipe, jourDuChallenge, periodeEnClair } from '@/components/campagnes/libelles';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { campagnePourEquipe } from '@/lib/serveur/campagnes';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Fiche d’un challenge collectif',
  robots: { index: false, follow: false },
};

/** Ce qui vient de changer, après un geste qui rouvre la fiche (lib/actions/campagnes-equipe.ts). */
const AVIS: Readonly<Record<string, string>> = {
  cree: 'Brouillon créé. Complétez ses textes et son règlement, puis publiez-le.',
  pilote: 'Brouillon du pilote prêt : relisez chaque texte et les dates avant de publier.',
  publie: 'Challenge publié : sa page est ouverte à tous.',
  archive: 'Challenge archivé : ses semaines sont closes, sa page reste lisible.',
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
  if (!usager) redirect(`/compte/connexion?suite=/administration/challenges/${encodeURIComponent(id)}`);
  if (!usager.estAdmin) notFound();
  const challenge = await campagnePourEquipe(vueDe(usager), id);
  if (!challenge) notFound();
  const { avis } = await searchParams;
  const message = typeof avis === 'string' ? AVIS[avis] : undefined;
  const brouillon = challenge.statut === 'brouillon';

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title={challenge.titreFr}
        lead={`${etatPourEquipe(challenge)}. ${periodeEnClair(challenge, 'fr')}.`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/challenges', label: 'Challenges' },
          { label: challenge.titreFr },
        ]}
      />
      <section className="sec">
        <div className="wrap pile fiche-equipe fiche-bureau">
          {message ? <MessageForm etat={{ reussi: true, message }} id="avis-challenge" /> : null}
          <p>
            <Link href={`/challenges/${challenge.slug}`}>
              {brouillon ? 'Voir la page, ouverte à l’équipe seulement' : 'Voir la page publique'}
            </Link>
          </p>
          <p>
            <Link href={`/administration/challenges/${challenge.id}/concours`}>Lots et tirages</Link>
          </p>
          {challenge.publieeLe ? (
            <p className="small">Publié le {jourDuChallenge(challenge.publieeLe, challenge, 'fr')}.</p>
          ) : null}
          {challenge.archiveeLe ? (
            <p className="small">Archivé le {jourDuChallenge(challenge.archiveeLe, challenge, 'fr')}.</p>
          ) : null}

          <div className="fiche-bureau__grille pile">
            {brouillon ? (
              <>
                <PublicationChallenge challenge={challenge} />
                <TextesEquipe challenge={challenge} />
                <ReglementEquipe challenge={challenge} />
                <SemainesEquipe challenge={challenge} />
              </>
            ) : (
              <>
                <SuiviChallenge challenge={challenge} />
                <SemainesEquipe challenge={challenge} />
                <ReglementEquipe challenge={challenge} />
                <TextesEquipe challenge={challenge} />
              </>
            )}
          </div>

          {brouillon ? (
            <GesteChallenge
              geste="supprimer"
              campagneId={challenge.id}
              libelle="Supprimer définitivement"
              confirmation={{
                titre: 'Supprimer le brouillon',
                texte: 'Ses textes et son règlement seront effacés. Personne ne s’y est inscrit.',
              }}
            />
          ) : null}
          {challenge.statut === 'publiee' ? (
            <GesteChallenge
              geste="archiver"
              campagneId={challenge.id}
              libelle="Archiver maintenant"
              confirmation={{
                titre: 'Archiver le challenge',
                texte:
                  'Les inscriptions ferment et les semaines encore ouvertes se closent telles quelles. Sa page reste lisible. Ce geste ne s’annule pas.',
              }}
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
