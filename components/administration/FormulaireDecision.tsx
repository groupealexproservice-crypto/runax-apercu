'use client';

import { useActionState, useId } from 'react';
import { ChampChoix, ChampZone, MessageForm } from '@/components/ui/Champs';
import { appliquerDecision } from '@/lib/actions/administration';
import { EXPLICATION_MAX, REGLES_COMMUNAUTE } from '@/lib/domain/moderation';
import type { DecisionSignalement } from '@/lib/serveur/communaute';

const LIBELLES: Record<DecisionSignalement, string> = {
  masquer: 'Masquer le contenu',
  retablir: 'Rétablir le contenu',
  classer: 'Classer sans suite',
};

/**
 * Décisions de l'équipe sur un signalement. Le bouton cliqué transmet sa décision. Masquer exige la règle enfreinte
 * et l'explication que l'auteur lira dans Mon espace (exposé des motifs, conformité C2).
 */
export function FormulaireDecision({
  signalementId,
  decisions,
}: {
  signalementId: string;
  decisions: readonly DecisionSignalement[];
}) {
  const [etat, action, enCours] = useActionState(appliquerDecision, {});
  const id = useId();
  const e = etat.erreurs ?? {};
  const avecMotifs = decisions.includes('masquer') && !etat.reussi;

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="signalementId" value={signalementId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      {avecMotifs ? (
        <>
          <ChampChoix
            id={`${id}-regle`}
            nom="regle"
            label="Règle enfreinte (pour masquer)"
            defaut={etat.valeurs?.regle ?? ''}
            erreur={e.regle}
            options={[
              { valeur: '', libelle: 'Choisissez la règle enfreinte' },
              ...REGLES_COMMUNAUTE.map((r) => ({ valeur: r.id, libelle: r.libelle })),
            ]}
          />
          <ChampZone
            id={`${id}-explication`}
            nom="explication"
            label="Explication pour l’auteur (pour masquer)"
            indice="L’auteur lit ce texte avec la règle citée et peut contester. Décrivez ce qui pose problème dans ce contenu, sans nommer la personne qui a signalé."
            defaut={etat.valeurs?.explication ?? ''}
            erreur={e.explication}
            maxLength={EXPLICATION_MAX}
            rows={3}
          />
        </>
      ) : null}
      {etat.reussi ? null : (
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
      )}
    </form>
  );
}
