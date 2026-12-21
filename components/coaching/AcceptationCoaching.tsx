'use client';

import { useActionState, useId } from 'react';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { repondreProposition } from '@/lib/actions/coaching';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';

// Texte français : la page du coaching n'est servie qu'en français (lib/i18n/pages.ts), comme l'accord enregistré.
const AVERTISSEMENT = TEXTES_CONSENTEMENT['avertissement-coaching'].textes.fr;

/**
 * Acceptation d'une proposition de coaching : l'avertissement de responsabilité est affiché, et la case doit être
 * cochée. La lecture est enregistrée avec la version du texte (registre des consentements, conformité C1).
 */
export function AcceptationCoaching({ affectationId }: { affectationId: string }) {
  const [etat, formAction, enCours] = useActionState(repondreProposition, {});
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    <form action={formAction} className="form">
      <input type="hidden" name="affectationId" value={affectationId} />
      <input type="hidden" name="reponse" value="accepter" />
      <section className="callout" aria-labelledby={`${id}-titre`}>
        <h4 id={`${id}-titre`} style={{ margin: 0 }}>
          {AVERTISSEMENT.titre}
        </h4>
        <p className="small" style={{ marginBottom: 0 }}>
          {AVERTISSEMENT.texte}
        </p>
      </section>
      <ChampCase
        id={`${id}-avertissement`}
        nom="avertissement"
        label="J’ai lu cet avertissement et je l’accepte."
        erreur={e.avertissement}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--sm btn--primary" disabled={enCours}>
          Accepter
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
