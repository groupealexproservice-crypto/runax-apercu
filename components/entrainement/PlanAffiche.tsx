import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import { nomJour, type PlanGenere } from '@/lib/domain/plan';
import { defaultLocale, intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { typographier } from '@/lib/i18n/typographie';

/**
 * Titre ou séance d'un plan enregistré. Un plan gardé en français, montré tel quel sur une page anglaise parce que le
 * générateur a changé depuis (planDansLaLangue, lib/domain/plans-enregistres.ts), y est marqué comme français : les
 * lecteurs d'écran le prononcent dans sa langue (WCAG 3.1.2). Le plan est enregistré avec des espaces ordinaires : les
 * espaces insécables du français (« 3 000 m ») ne sont posées qu'ici.
 */
export function TexteDuPlan({ texte, langue, languePage }: { texte: string; langue: Locale; languePage: Locale }) {
  const affiche = langue === defaultLocale ? typographier(texte) : texte;
  return langue === languePage ? <>{affiche}</> : <span lang={intlLocale[langue]}>{affiche}</span>;
}

/**
 * Rendu d'un plan d'exemple. Le générateur et « Mes plans » affichent le même contenu, avec la même mise en garde.
 * Les libellés et les séances sont dans la langue du plan : celle de la page, ou le français d'un plan enregistré
 * montré tel quel sur une page anglaise. Dans ce cas, le plan est marqué comme français, et la mention santé, qui suit
 * toujours la page, dans la langue de la page.
 */
export function PlanAffiche({
  plan,
  langue = defaultLocale,
  languePage = langue,
}: {
  plan: PlanGenere;
  langue?: Locale;
  languePage?: Locale;
}) {
  const t = textesPlans[langue].affichage;
  const autreLangue = langue !== languePage;
  return (
    <div className="outil" lang={autreLangue ? intlLocale[langue] : undefined}>
      <p>
        <Badge variant="example">{t.badge}</Badge>
      </p>
      <p className="outil__etiquette">{t.intro}</p>
      {plan.semaines.map((s) => (
        <article key={s.numero} className="plan-semaine">
          <h2>
            {remplir(t.semaine, { n: s.numero })}
            {s.allegee ? ` · ${t.allegee}` : ''}
          </h2>
          <p>{remplir(t.phase, { phase: t.phases[s.phase], duree: s.dureeTotaleMin })}</p>
          <ol>
            {s.seances.map((seance) => (
              <li key={`${s.numero}-${seance.jour}-${seance.type}`}>
                <strong>{remplir(t.seance, { jour: nomJour(seance.jour, langue), titre: seance.titre })}</strong> ·{' '}
                {remplir(t.duree, { duree: seance.dureeMin })}
                <p>{seance.description}</p>
              </li>
            ))}
          </ol>
        </article>
      ))}
      <HealthNote physio lang={autreLangue ? intlLocale[languePage] : undefined} />
    </div>
  );
}
