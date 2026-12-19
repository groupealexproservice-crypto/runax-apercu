import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { libelleAction, libelleActeur, libelleCible } from '@/lib/domain/audit';
import { journalPourEquipe } from '@/lib/serveur/audit';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Journal des décisions',
  robots: { index: false, follow: false },
};

const FORMAT_DATE = new Intl.DateTimeFormat('fr-CA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Montreal',
});

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/journal');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const evenements = await journalPourEquipe(vueDe(usager));
  const pluriel = evenements.length > 1 ? 's' : '';

  return (
    <>
      <PageHero
        kicker="Équipe BENEX ATHLETIC"
        title="Journal des décisions"
        lead={`${evenements.length} décision${pluriel} inscrite${pluriel}, les plus récentes d’abord. Le journal ne contient aucun texte saisi par les personnes.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Journal des décisions' }]}
      />
      <section className="sec">
        <div className="wrap">
          {evenements.length === 0 ? (
            <p className="callout">Aucune décision inscrite pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {evenements.map((evenement) => (
                <li key={evenement.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      <time dateTime={evenement.creeLe}>{FORMAT_DATE.format(new Date(evenement.creeLe))}</time>
                      {' · '}
                      {libelleActeur(evenement.acteurRole)}
                    </p>
                    <h2 className="carte-sortie__titre">{libelleAction(evenement.action)}</h2>
                    <p className="small">
                      Objet : {libelleCible(evenement.cibleType)}
                      {evenement.signalementId ? ' · décision prise sur un signalement' : ''}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
