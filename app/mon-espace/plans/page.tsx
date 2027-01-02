import type { Metadata } from 'next';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { EtatVide } from '@/components/espace/EtatVide';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { ApercuObjectifPrive } from '@/components/race/ApercuObjectifPrive';
import { LIMITE_PLANS_PAR_COMPTE, planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { formaterDateLongue, premierDuMois } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { apercuObjectifAutoriseEnEssai } from '@/lib/race-strategy/apercu-essai';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesMesPlans[await langueDeLaRequete()].liste;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

/** Jour de l'enregistrement, à l'heure de Montréal : « 21 déc. 2026 », « Dec 21, 2026 ». */
function jourDe(instant: string, langue: Locale): string {
  const format = new Intl.DateTimeFormat(intlLocale[langue], { dateStyle: 'medium', timeZone: 'America/Montreal' });
  return premierDuMois(format.format(new Date(instant)), langue);
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/plans');
  const langue = await langueDeLaRequete();
  const t = textesMesPlans[langue];
  const plans = await plansDe(usager.id);

  const compte = (
    <p className="small">{remplir(accorder(t.liste.compte, plans.length, langue), { max: LIMITE_PLANS_PAR_COMPTE })}</p>
  );
  const actions = (
    <>
      <Lien className="btn btn--primary" href="/entrainement/plans">
        {t.liste.creer}
      </Lien>
      <Lien className="btn btn--ghost" href="/mon-espace">
        {t.liste.retour}
      </Lien>
    </>
  );

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.liste.titre}
        lead={t.liste.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil.plans },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau plans-bureau">
          {plans.length === 0 ? (
            <>
              <EtatVide espace="entrainement" texte={t.liste.aucun} suite={t.liste.aucunSuite}>
                {actions}
              </EtatVide>
              {compte}
            </>
          ) : (
            <>
              <ul className="liste-sorties">
                {plans.map((enregistre) => {
                  const montre = planDansLaLangue(enregistre, langue);
                  return (
                    <li key={enregistre.id}>
                      <article className="carte-sortie">
                        <h2>
                          <Lien href={`/mon-espace/plans/${enregistre.id}`}>
                            <TexteDuPlan texte={montre.titre} langue={montre.langue} languePage={langue} />
                          </Lien>
                        </h2>
                        <p className="small">
                          {remplir(t.liste.enregistre, { date: jourDe(enregistre.creeLe, langue) })}
                        </p>
                        {enregistre.plan.debut ? (
                          <p className="small">
                            {remplir(t.place.liste, { date: formaterDateLongue(enregistre.plan.debut, langue) })}
                          </p>
                        ) : null}
                      </article>
                    </li>
                  );
                })}
              </ul>
              {compte}
              <div className="btn-row">{actions}</div>
            </>
          )}
          {apercuObjectifAutoriseEnEssai(usager) ? <ApercuObjectifPrive /> : null}
        </div>
      </section>
    </>
  );
}
