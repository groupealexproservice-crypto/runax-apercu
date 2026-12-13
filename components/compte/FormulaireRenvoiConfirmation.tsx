'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { renvoyerMaConfirmation } from '@/lib/actions/securite';

export function FormulaireRenvoiConfirmation({ libelle = 'Recevoir un nouveau lien' }: { libelle?: string }) {
  const [etat, action, enCours] = useActionState(renvoyerMaConfirmation, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? 'Demande…' : libelle}
        </button>
      </div>
    </form>
  );
}
