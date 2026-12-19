import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHero } from '@/components/ui/PageHero';
import { libelleStatutAffectation } from '@/lib/domain/coaching';
import { athletesDeCoach, estCoach } from '@/lib/serveur/coaching';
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

  return (
    <>
      <PageHero
        kicker="Espace coach"
        title="Mes athlètes"
        lead="Vous voyez ici le pseudo des athlètes qui vous sont rattachés et les programmes que vous rédigez. Aucune sortie, donnée de santé ni position n’apparaît dans cet espace."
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
                    {a.statut === 'active' ? (
                      <p>
                        <Link href={`/mon-espace/coach/athletes/${a.affectationId}`}>Ouvrir le suivi</Link>
                      </p>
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
