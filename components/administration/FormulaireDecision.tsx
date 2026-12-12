'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { appliquerDecision } from '@/lib/actions/administration';
import type { DecisionSignalement } from '@/lib/serveur/communaute';

const LIBELLES: Record<DecisionSignalement, string> = {
  masquer: 'Masquer le contenu',
  retablir: 'Rétablir le contenu',
  classer: 'Classer sans suite',
};

/** Décisions de l'équipe sur un signalement. Le bouton cliqué transmet sa décision. */
export function FormulaireDecision({
  signalementId,
  decisions,
}: {
  signalementId: string;
  decisions: readonly DecisionSignalement[];
}) {
  const [etat, action, enCours] = useActionState(appliquerDecision, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <input type="hidden" name="signalementId" value={signalementId} />
      <div className="btn-row">
        {decisions.map((d) => (
          <button
            key={d}
            type="submit"
            name="decision"
            value={d}
            className={`btn btn--sm ${d === 'masquer' ? 'btn--primary' : 'btn--ghost'}`}
            disabled={enCours}
          >
            {LIBELLES[d]}
          </button>
        ))}
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
