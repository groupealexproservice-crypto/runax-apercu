'use client';

import { useActionState } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { ajouterSeanceAuPlan, comparerSeance, deciderProposition } from '@/lib/actions/plans';
import { clock } from '@/lib/domain/activite-fusion';
import type { SeanceFusion } from '@/lib/domain/entrainement-fusion';

export function SeancesStructurees({
  planId,
  version,
  seances,
  proposition,
}: {
  planId: string;
  version: number;
  seances: SeanceFusion[];
  proposition: { deltaSecKm: number } | null;
}) {
  const [ajout, actionAjout, ajoutEnCours] = useActionState(ajouterSeanceAuPlan, {});
  const [comparaison, actionCompare, compareEnCours] = useActionState(comparerSeance, {});
  const [decision, actionDecision, decisionEnCours] = useActionState(deciderProposition, {});
  const titreId = `seances-titre-${planId}`;

  return (
    <section aria-labelledby={titreId}>
      <h2 id={titreId}>Séances à répétitions</h2>
      <p>Version du plan : {version}. Une proposition du coach ne s’applique que si vous l’acceptez.</p>
      {proposition ? (
        <div className="callout">
          <p>
            Le coach propose un écart de {proposition.deltaSecKm > 0 ? '+' : ''}
            {proposition.deltaSecKm} s/km sur les séances prévues après aujourd’hui.
          </p>
          <form action={actionDecision} className="btn-row">
            <input type="hidden" name="planId" value={planId} />
            <button
              className="btn btn--primary"
              type="submit"
              name="decision"
              value="accepter"
              disabled={decisionEnCours}
            >
              Accepter
            </button>
            <button className="btn btn--ghost" type="submit" name="decision" value="refuser" disabled={decisionEnCours}>
              Refuser
            </button>
          </form>
          <MessageForm etat={decision} id={`decision-allure-${planId}`} />
        </div>
      ) : null}
      {seances.length === 0 ? <p>Aucune séance à répétitions sur ce plan.</p> : null}
      <ul>
        {seances.map((seance, index) => {
          const travaux = seance.blocks.filter((bloc) => bloc.phase === 'work');
          const cible = travaux[0]?.phase === 'work' ? travaux[0].targetSecKm : null;
          return (
            <li key={`${seance.localDay}-${index}`}>
              <p>
                {seance.localDay} · {seance.status === 'planned' ? 'prévue' : 'réalisée'} · {travaux.length} répétitions
                {cible ? ` · cible ${clock(cible)} /km` : ''}
              </p>
              <form action={actionCompare} className="form">
                <input type="hidden" name="planId" value={planId} />
                <input type="hidden" name="index" value={String(index)} />
                <label>
                  Temps de chaque répétition, séparés par des virgules
                  <input name="temps" required placeholder="4:50, 4:59" />
                </label>
                <button className="btn btn--ghost" type="submit" disabled={compareEnCours}>
                  Comparer au prévu
                </button>
              </form>
            </li>
          );
        })}
      </ul>
      <MessageForm etat={comparaison} id={`comparaison-seance-${planId}`} />
      <form action={actionAjout} className="form">
        <input type="hidden" name="planId" value={planId} />
        <h3>Ajouter une séance</h3>
        <label>
          Date
          <input type="date" name="localDay" required />
        </label>
        <label>
          Répétitions
          <input name="count" inputMode="numeric" required defaultValue="2" />
        </label>
        <label>
          Distance d’une répétition, en mètres
          <input name="metres" inputMode="numeric" required defaultValue="1000" />
        </label>
        <label>
          Récupération, en secondes
          <input name="recoverySeconds" inputMode="numeric" required defaultValue="90" />
        </label>
        <label>
          Allure cible, en m:ss par kilomètre
          <input name="target" required defaultValue="5:00" />
        </label>
        <button className="btn btn--primary" type="submit" disabled={ajoutEnCours}>
          Ajouter la séance
        </button>
        <MessageForm etat={ajout} id={`ajout-seance-${planId}`} />
      </form>
    </section>
  );
}
