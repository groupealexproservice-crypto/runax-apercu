import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { FormulaireMessage } from '@/components/espace/FormulaireMessage';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateHeure } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { filPourEquipe, filsRecents } from '@/lib/serveur/suivi';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Messages de suivi',
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ athlete?: string | string[]; coach?: string | string[] }>;
}) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/messages');
  if (!usager.estAdmin) notFound();
  const params = await searchParams;
  const athlete = typeof params.athlete === 'string' ? params.athlete : '';
  const coach = typeof params.coach === 'string' ? params.coach : '';
  const fil = athlete !== '' && coach !== '' ? await filPourEquipe(usager.id, athlete, coach, usager.estAdmin) : null;
  const recents = await filsRecents(vueDe(usager), 30);
  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Messages de suivi"
        lead="L’équipe autorisée peut lire et écrire un fil Athlète ↔ Coach. Le texte n’apparaît que dans le fil ouvert."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration', label: 'Pilotage' },
          { label: 'Messages' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile messages-bureau">
          <p>
            <Link href="/administration">Retour au pilotage</Link>
          </p>
          <div className="messages-bureau__grille pile">
            <div className="pile">
              {recents.length === 0 ? <p className="callout">Aucun message.</p> : null}
              <ul className="liste-sorties">
                {recents.map((message) => (
                  <li key={`${message.athleteId}-${message.coachId}-${message.creeLe}`}>
                    <p>
                      <Link
                        href={`/administration/messages?athlete=${encodeURIComponent(message.athleteId)}&coach=${encodeURIComponent(message.coachId)}`}
                      >
                        Fil de {message.athlete} avec {message.coach}
                      </Link>{' '}
                      · {formaterDateHeure(message.creeLe, 'fr')}
                      {message.auteur === 'equipe' ? ' · message de l’équipe' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pile">
              {fil ? (
                <>
                  <h2>
                    Fil ouvert : {fil.pseudos.athlete} avec {fil.pseudos.coach}
                  </h2>
                  <ol className="liste-sorties">
                    {fil.messages.map((message) => (
                      <li key={message.id}>
                        <article className="carte-sortie">
                          <p className="carte-sortie__meta">
                            {message.auteur === 'coach' ? 'Coach' : message.auteur === 'athlete' ? 'Athlète' : 'Équipe'}
                            {message.alerteCode ? ' · Message automatique' : ''} ·{' '}
                            {formaterDateHeure(message.creeLe, 'fr')}
                          </p>
                          <p className="texte-libre">{message.texte}</p>
                        </article>
                      </li>
                    ))}
                  </ol>
                  <FormulaireMessage correspondant="" athleteId={fil.athleteId} coachId={fil.coachId} />
                </>
              ) : athlete !== '' && coach !== '' ? (
                <p className="callout">Ce fil n’existe pas.</p>
              ) : (
                <p className="callout">Ouvrez un fil pour le lire.</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
