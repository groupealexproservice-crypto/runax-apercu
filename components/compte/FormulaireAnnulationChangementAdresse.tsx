'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { annulerMonChangementAdresse } from '@/lib/actions/securite';

export function FormulaireAnnulationChangementAdresse() {
  const [etat, action, enCours] = useActionState(annulerMonChangementAdresse, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? 'Annulation…' : 'Annuler cette demande'}
        </button>
      </div>
    </form>
  );
}
