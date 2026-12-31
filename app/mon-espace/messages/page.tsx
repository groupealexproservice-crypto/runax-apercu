import type { Metadata } from 'next';
import { SeancesStructurees } from '@/components/entrainement/SeancesStructurees';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMessagesCoach } from '@/lib/i18n/textes/messages-coach';
import { estCoach } from '@/lib/serveur/coaching';
import { journalDe } from '@/lib/serveur/journal';
import { alluresDe, plansDe } from '@/lib/serveur/plans-enregistres';
import { correspondantsDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesMessagesCoach[await langueDeLaRequete()].liste.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/messages');
  const langue = await langueDeLaRequete();
  const t = textesMessagesCoach[langue].liste;
  const correspondants = await correspondantsDe(usager.id);
  const coach = await estCoach(usager.id);
  const plans = await plansDe(usager.id);
  const allures = await alluresDe(usager.id);
  const journal = await journalDe(usager.id);
  const alluresDuPlan = (id: string) => allures.find(({ planId }) => planId === id);
  const propositionsAllure = plans.filter(({ id }) => alluresDuPlan(id)?.proposition);
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <section aria-labelledby="coach-pro-titre">
            <h2 id="coach-pro-titre">{t.entrainementTitre}</h2>
            <p>{t.entrainementTexte}</p>
            <div className="btn-row">
              <Lien className="btn btn--primary" href="/mon-espace/coaching">
                {t.ouvrirPlan}
              </Lien>
              <Lien className="btn btn--ghost" href="/entrainement/plans">
                {t.creerPlan}
              </Lien>
              {coach ? (
                <Lien className="btn btn--ghost" href="/mon-espace/coach">
                  {t.espaceCoach}
                </Lien>
              ) : null}
            </div>
          </section>
          {propositionsAllure.map((enregistre) => (
            <SeancesStructurees
              key={enregistre.id}
              planId={enregistre.id}
              version={enregistre.plan.version ?? 1}
              seances={enregistre.plan.seancesStructurees ?? []}
              allures={alluresDuPlan(enregistre.id)}
              sorties={journal}
            />
          ))}
          {correspondants.length === 0 ? (
            <p className="callout">{coach ? t.aucunFilCoach : t.aucunFilAthlete}</p>
          ) : (
            <ul className="liste-sorties">
              {correspondants.map((c) => (
                <li key={`${c.role}-${c.id}`}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {c.clos ? t.suiviTermine : c.role === 'coach' ? t.coach : t.athlete}
                    </p>
                    <h2 className="carte-sortie__titre">
                      <Lien href={`/mon-espace/messages/${c.id}`}>{c.pseudo}</Lien>
                    </h2>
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
