import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { libelleStatutAffectation } from '@/lib/domain/coaching';
import { libelleDiscipline, libelleNiveau } from '@/lib/domain/onboarding';
import { dateDuJour } from '@/lib/domain/validation';
import { athletesDeCoach, estCoach } from '@/lib/serveur/coaching';
import { suiviDesAthletes } from '@/lib/serveur/suivi';
import { alerteOuverte } from '@/lib/domain/pilotage';
import { deciderAlerteCoach } from '@/lib/actions/pilotage';
import { posteDe } from '@/lib/serveur/pilotage';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Espace coach',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/coach');
  // Sans le rôle coach, l'espace n'existe pas pour cette personne.
  if (!(await estCoach(usager.id))) notFound();
  const athletes = await athletesDeCoach(usager.id);
  const suivis = new Map((await suiviDesAthletes(usager.id, dateDuJour(new Date()))).map((s) => [s.athleteId, s]));
  const postes = new Map(
    await Promise.all(
      athletes
        .filter((athlete) => athlete.statut === 'active')
        .map(async (athlete) => [athlete.athleteId, await posteDe(athlete.athleteId)] as const),
    ),
  );

  return (
    <>
      <PageHero
        kicker="Espace coach"
        title="Mes athlètes"
        lead="Vous voyez le pseudo, le profil de coureur, les alertes de charge (effort ressenti et durée) et les messages. La fréquence cardiaque et la position ne sont pas montrées."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Espace coach' },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          {athletes.length === 0 ? (
            <p className="callout">
              Aucun athlète rattaché pour l’instant. L’équipe BENEX ATHLETIC rattache les athlètes à chaque coach.
            </p>
          ) : (
            <ul className="liste-sorties">
              {athletes.map((a) => (
                <li key={a.affectationId}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {libelleStatutAffectation(a.statut)} · {a.nbProgrammesPublies} programme(s) publié(s)
                    </p>
                    <h2 className="carte-sortie__titre">{a.athletePseudo}</h2>
                    {a.statut === 'active' ? <StatutAlertes alertes={postes.get(a.athleteId)?.alertes ?? []} /> : null}
                    {a.statut === 'active' ? (
                      <>
                        {suivis.get(a.athleteId)?.profil ? (
                          <p className="small">
                            {libelleDiscipline(suivis.get(a.athleteId)?.profil?.discipline ?? '')} ·{' '}
                            {libelleNiveau(suivis.get(a.athleteId)?.profil?.niveau ?? '')} ·{' '}
                            {suivis.get(a.athleteId)?.profil?.volumeHebdoMin} min/semaine ·{' '}
                            {suivis.get(a.athleteId)?.profil?.objectif}
                          </p>
                        ) : (
                          <p className="small">Profil de coureur pas encore rempli.</p>
                        )}
                        <p className="small">Charge sur 7 jours : {suivis.get(a.athleteId)?.charge7 ?? 0} points.</p>
                        {(suivis.get(a.athleteId)?.alertes.length ?? 0) > 0 ? (
                          <ul>
                            {suivis.get(a.athleteId)?.alertes.map((alerte) => (
                              <li key={alerte.code}>{alerte.message}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="small">Aucune alerte de charge sur 7 jours.</p>
                        )}
                        {(postes.get(a.athleteId)?.alertes ?? [])
                          .filter((alerte) => alerteOuverte(alerte.statut))
                          .map((alerte) => (
                            <div key={alerte.id} className="btn-row">
                              <form action={deciderAlerteCoach}>
                                <input type="hidden" name="athleteId" value={a.affectationId} />
                                <input type="hidden" name="alerteId" value={alerte.id} />
                                <button
                                  className="btn btn--primary"
                                  type="submit"
                                  name="decision"
                                  value="validee_envoyee"
                                >
                                  Valider
                                </button>
                              </form>
                              <form action={deciderAlerteCoach}>
                                <input type="hidden" name="athleteId" value={a.affectationId} />
                                <input type="hidden" name="alerteId" value={alerte.id} />
                                <button className="btn btn--ghost" type="submit" name="decision" value="ignoree">
                                  Ignorer
                                </button>
                              </form>
                              <Link className="btn btn--ghost" href={`/mon-espace/coach/athletes/${a.affectationId}`}>
                                Ajuster
                              </Link>
                            </div>
                          ))}
                        <p>
                          <Link href={`/mon-espace/coach/athletes/${a.affectationId}`}>Ouvrir le suivi</Link>
                          {' · '}
                          <Link href={`/mon-espace/messages/${a.athleteId}`}>Écrire</Link>
                        </p>
                      </>
                    ) : (
                      <p className="small">
                        En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.
                      </p>
                    )}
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

function StatutAlertes({ alertes }: { alertes: { statut: string; code: string }[] }) {
  const ouvertes = alertes.filter((alerte) => alerte.statut === 'detectee' || alerte.statut === 'a_valider_coach');
  const rouge = ouvertes.some((alerte) => alerte.code === 'mots-cles' || alerte.statut === 'a_valider_coach');
  const classe = ouvertes.length === 0 ? '' : rouge ? ' pastille-statut--rouge' : ' pastille-statut--ambre';
  const texte =
    ouvertes.length === 0
      ? 'Aucune alerte ouverte'
      : `${ouvertes.length} alerte${ouvertes.length > 1 ? 's' : ''} ouverte${ouvertes.length > 1 ? 's' : ''}`;
  return <p className={`pastille-statut${classe}`}>{texte}</p>;
}
