import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import { nomJour, type PlanGenere } from '@/lib/domain/plan';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesPlans } from '@/lib/i18n/textes/plans';

/**
 * Rendu d'un plan d'exemple. Le générateur et « Mes plans » affichent le même contenu, avec la même mise en garde.
 * Les libellés suivent la langue reçue (français par défaut : « Mes plans » n'est pas traduit) ; le titre et la
 * description des séances sont ceux du plan, générés dans la langue de la page (lib/domain/plan.ts) ou, pour un plan
 * enregistré, gardés tels quels en français.
 */
export function PlanAffiche({ plan, langue = defaultLocale }: { plan: PlanGenere; langue?: Locale }) {
  const t = textesPlans[langue].affichage;
  return (
    <div className="outil">
      <p>
        <Badge variant="example">{t.badge}</Badge>
      </p>
      <p className="outil__etiquette">{t.intro}</p>
      {plan.semaines.map((s) => (
        <article key={s.numero} className="plan-semaine">
          <h3>
            {remplir(t.semaine, { n: s.numero })}
            {s.allegee ? ` · ${t.allegee}` : ''}
          </h3>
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
      <HealthNote physio />
    </div>
  );
}
