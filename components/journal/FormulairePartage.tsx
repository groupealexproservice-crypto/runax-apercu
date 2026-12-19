'use client';

import { useActionState, useId } from 'react';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { changerPartage } from '@/lib/actions/journal';

/**
 * Partage d'une sortie avec les membres. Rien n'est partagé sans la case de consentement.
 * `autorise` est faux pour une sortie qui ne peut pas être partagée (origine Strava, par exemple).
 */
export function FormulairePartage({
  sortieId,
  partage,
  autorise,
}: {
  sortieId: string;
  partage: 'prive' | 'membres';
  autorise: boolean;
}) {
  const [etat, action, enCours] = useActionState(changerPartage, {});
  const id = useId();
  const actuel = etat.valeurs?.partage ?? partage;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="sortieId" value={sortieId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>Visibilité de la sortie</legend>
        <div className="checks">
          <label className="check">
            <input type="radio" name="partage" value="prive" defaultChecked={actuel !== 'membres'} />
            Privée : seulement dans mon journal
          </label>
          <label className="check">
            <input
              type="radio"
              name="partage"
              value="membres"
              defaultChecked={actuel === 'membres'}
              disabled={!autorise}
            />
            Partagée avec les membres connectés
          </label>
        </div>
      </fieldset>
      {autorise ? (
        <ChampCase
          id={`${id}-consentement`}
          nom="consentement"
          label="Je comprends que le titre, la distance, la durée, le dénivelé et les notes de cette sortie seront visibles des membres connectés. Je peux la retirer à tout moment."
          erreur={e.consentement}
        />
      ) : (
        <p className="callout callout--warn">Cette sortie ne peut pas être partagée avec les membres.</p>
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || !autorise}>
          {enCours ? 'Enregistrement…' : 'Enregistrer la visibilité'}
        </button>
      </div>
    </form>
  );
}
