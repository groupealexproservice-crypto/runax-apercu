import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { FormulaireDecision } from '@/components/administration/FormulaireDecision';
import { PageHero } from '@/components/ui/PageHero';
import type { DecisionSignalement, SignalementEquipe } from '@/lib/serveur/communaute';
import { signalementsPourEquipe } from '@/lib/serveur/communaute';
import { actionDeciderSocial } from '@/lib/actions/social';
import { signalementsSocialOuverts } from '@/lib/serveur/social';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Signalements',
  robots: { index: false, follow: false },
};

function statut(s: SignalementEquipe): string {
  if (s.statut === 'ouvert') return 'Ouvert';
  if (s.statut === 'classe') return 'Classé';
  return s.cible.type === 'membre' ? 'Mesure prise sur le profil' : 'Contenu masqué';
}

function date(instant: string): string {
  return formaterJour(instant, 'fr');
}

/**
 * Décisions proposées selon l'état du contenu. Un profil ne se masque pas : l'équipe y applique des mesures (pseudo
 * remplacé, présentation retirée) ou classe le signalement.
 */
function decisionsPour(s: SignalementEquipe): DecisionSignalement[] {
  if (!s.cible.disponible) return ['classer'];
  if (s.cible.type === 'membre') return ['masquer', 'classer'];
  return s.cible.masquee ? ['retablir', 'classer'] : ['masquer', 'classer'];
}

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/signalements');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const signalements = await signalementsPourEquipe(vueDe(usager));
  const social = await signalementsSocialOuverts();
  const ouverts = signalements.filter((s) => s.statut === 'ouvert').length;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Signalements"
        lead={`${ouverts} signalement${ouverts > 1 ? 's' : ''} ouvert${ouverts > 1 ? 's' : ''}. Lisez le contenu avant de décider.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Signalements' }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p className="small">
            <Link href="/administration/contestations">Contestations</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link> ·{' '}
            <Link href="/administration/coachs">Coachs et affectations</Link> ·{' '}
            <Link href="/administration/comptes">Comptes</Link> ·{' '}
            <Link href="/administration/avis">Avis d’incident</Link>
          </p>
          {signalements.length === 0 ? (
            <p className="callout">Aucun signalement pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {signalements.map((s) => (
                <li key={s.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {s.motif} · {date(s.creeLe)} · {statut(s)}
                      {s.fermeLe ? ` le ${date(s.fermeLe)}` : ''}
                    </p>
                    <h2 className="carte-sortie__titre">{s.cible.titre}</h2>
                    {s.cible.disponible ? (
                      <>
                        <p className="small">
                          Auteur : {s.cible.auteur}
                          {s.cible.masquee ? ' · déjà masqué' : ''}
                        </p>
                        {s.cible.detail ? <p className="texte-libre">{s.cible.detail}</p> : null}
                      </>
                    ) : (
                      <p className="small">{s.cible.detail || 'Contenu non accessible.'}</p>
                    )}
                    {s.precision ? <p className="small">Précisions de la personne : {s.precision}</p> : null}
                    {s.statut === 'ouvert' ? (
                      <FormulaireDecision
                        signalementId={s.id}
                        decisions={decisionsPour(s)}
                        profil={
                          s.cible.type === 'membre' && s.cible.disponible
                            ? { presentation: s.cible.detail !== '' }
                            : undefined
                        }
                        langueAuteur={s.cible.langueAuteur}
                      />
                    ) : null}
                  </article>
                </li>
              ))}
            </ul>
          )}
          <h2>Clubs, challenges et événements</h2>
          <SignalementsSocial ouverts={social} />
        </div>
      </section>
    </>
  );
}

function SignalementsSocial({ ouverts }: { ouverts: Awaited<ReturnType<typeof signalementsSocialOuverts>> }) {
  if (ouverts.length === 0) return <p>Aucun signalement ouvert sur un club, un challenge ou un événement.</p>;
  return (
    <ul>
      {ouverts.map((signalement) => (
        <li key={signalement.id}>
          <p>
            {signalement.cibleType} · {signalement.motif}
            {signalement.precision ? ` · ${signalement.precision}` : ''}
          </p>
          <form action={actionDeciderSocial} className="btn-row">
            <input type="hidden" name="signalementId" value={signalement.id} />
            <button className="btn btn--primary" type="submit" name="decision" value="masquer">
              Masquer
            </button>
            <button className="btn btn--ghost" type="submit" name="decision" value="classer">
              Classer sans masquer
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
