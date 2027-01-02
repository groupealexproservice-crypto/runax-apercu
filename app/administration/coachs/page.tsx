import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { FormulaireAffectation } from '@/components/coaching/FormulaireAffectation';
import { FormulaireRoleCoach } from '@/components/coaching/FormulaireRoleCoach';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { retirerRoleCoachAction, terminerAffectationEquipe } from '@/lib/actions/coaching';
import { affectationOuverte, avisCoaching, libelleStatutAffectation } from '@/lib/domain/coaching';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { affectationsPourEquipe, coachsPourEquipe } from '@/lib/serveur/coaching';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Coachs et affectations',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/coachs');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis);
  const vue = vueDe(usager);
  const [coachs, affectations] = await Promise.all([coachsPourEquipe(vue), affectationsPourEquipe(vue)]);

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Coachs et affectations"
        lead="Le rôle coach est accordé par l’équipe, jamais à l’inscription. Une athlète n’est rattachée à un coach qu’après avoir accepté la proposition."
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Coachs et affectations' }]}
      />
      <section className="sec">
        <div className="wrap pile coachs-bureau">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <p className="small">
            <Link href="/administration/signalements">Signalements</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link>
          </p>

          <div className="coachs-bureau__grille pile">
            <div className="pile">
              <h2>Accorder le rôle coach</h2>
              <FormulaireRoleCoach />

              <h2>Proposer une affectation</h2>
              <p className="small">
                La proposition reste en attente jusqu’à l’accord de l’athlète. Sans cet accord, le coach n’a accès à
                aucune donnée.
              </p>
              <FormulaireAffectation />
            </div>
            <div className="pile">
              <h2>Coachs</h2>
              {coachs.length === 0 ? (
                <p className="callout">Aucun coach pour l’instant.</p>
              ) : (
                <ul className="liste-sorties">
                  {coachs.map((c) => (
                    <li key={c.usagerId}>
                      <article className="carte-sortie">
                        <h3 className="carte-sortie__titre">{c.pseudo}</h3>
                        <p className="carte-sortie__meta">
                          Rôle accordé le {formaterJour(c.accordeLe, 'fr')} · {c.nbAthletesActifs} athlète(s) actif(s)
                        </p>
                        <BoutonCoaching
                          action={retirerRoleCoachAction}
                          champs={{ coachId: c.usagerId }}
                          libelle="Retirer le rôle coach"
                          variante="secondaire"
                        />
                      </article>
                    </li>
                  ))}
                </ul>
              )}

              <h2>Affectations</h2>
              {affectations.length === 0 ? (
                <p className="callout">Aucune affectation pour l’instant.</p>
              ) : (
                <ul className="liste-sorties">
                  {affectations.map((a) => (
                    <li key={a.id}>
                      <article className="carte-sortie">
                        <p className="carte-sortie__meta">
                          {libelleStatutAffectation(a.statut, 'fr')} · proposée le {formaterJour(a.proposeeLe, 'fr')}
                        </p>
                        <h3 className="carte-sortie__titre">
                          Coach : {a.coachPseudo} · Athlète : {a.athletePseudo}
                        </h3>
                        {affectationOuverte(a.statut) ? (
                          <BoutonCoaching
                            action={terminerAffectationEquipe}
                            champs={{ affectationId: a.id }}
                            libelle="Mettre fin à l’affectation"
                            variante="secondaire"
                          />
                        ) : null}
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
