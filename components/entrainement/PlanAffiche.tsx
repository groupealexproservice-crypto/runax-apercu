import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import { NOMS_JOURS, type PlanGenere } from '@/lib/domain/plan';

const PHASES: Record<PlanGenere['semaines'][number]['phase'], string> = {
  base: 'base',
  developpement: 'développement',
  affutage: 'affûtage',
};

/** Rendu d'un plan d'exemple. Le générateur et « Mes plans » affichent le même contenu, avec la même mise en garde. */
export function PlanAffiche({ plan }: { plan: PlanGenere }) {
  return (
    <div className="outil">
      <p>
        <Badge variant="example">Exemple : à valider par un entraîneur avant usage</Badge>
      </p>
      <p className="outil__etiquette">
        Structure générée à partir de vos réponses. Aucune allure cible n&apos;est calculée ici ; le plan ne tient pas
        compte de votre historique médical.
      </p>
      {plan.semaines.map((s) => (
        <article key={s.numero} className="plan-semaine">
          <h3>
            Semaine {s.numero}
            {s.allegee ? ' · allégée' : ''}
          </h3>
          <p>
            Phase : {PHASES[s.phase]} · volume total {s.dureeTotaleMin} min
          </p>
          <ol>
            {s.seances.map((seance) => (
              <li key={`${s.numero}-${seance.jour}-${seance.type}`}>
                <strong>
                  {NOMS_JOURS[seance.jour]} : {seance.titre}
                </strong>{' '}
                · {seance.dureeMin} min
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
