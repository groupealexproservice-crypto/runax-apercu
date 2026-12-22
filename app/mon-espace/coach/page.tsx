import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { libelleStatutAffectation } from '@/lib/domain/coaching';
import { getT } from '@/lib/i18n/messages';
import { accorder } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { athletesDeCoach, estCoach } from '@/lib/serveur/coaching';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesEspaceCoach[await langueDeLaRequete()].athletes.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/coach');
  // Sans le rôle coach, l'espace n'existe pas pour cette personne.
  if (!(await estCoach(usager.id))) notFound();
  const langue = await langueDeLaRequete();
  const { espace, athletes: t } = textesEspaceCoach[langue];
  const athletes = await athletesDeCoach(usager.id);

  return (
    <>
      <PageHero
        kicker={espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: espace },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {athletes.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul className="liste-sorties">
              {athletes.map((a) => (
                <li key={a.affectationId}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {libelleStatutAffectation(a.statut, langue)} ·{' '}
                      {accorder(t.publies, a.nbProgrammesPublies, langue)}
                    </p>
                    <h2 className="carte-sortie__titre">{a.athletePseudo}</h2>
                    {a.statut === 'active' ? (
                      <p>
                        <Lien href={`/mon-espace/coach/athletes/${a.affectationId}`}>{t.ouvrir}</Lien>
                      </p>
                    ) : (
                      <p className="small">{t.enAttente}</p>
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
