'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { actionAccepterInvitation } from '@/lib/actions/clubs';
import { textesClubs } from '@/lib/i18n/textes/clubs';

/** Entre dans le club par le lien reçu ; un refus (place prise entre-temps, club complet) se lit sous le bouton. */
export function AccepterInvitation({ jeton }: { jeton: string }) {
  const [etat, envoyer, enCours] = useActionState(actionAccepterInvitation, {});
  const id = useId();
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name="jeton" value={jeton} />
      <div className="btn-row">
        <button
          className="btn btn--primary"
          type="submit"
          disabled={enCours}
          aria-describedby={etat.message ? id : undefined}
        >
          {textesClubs[useLangue()].invitation.accepter}
        </button>
      </div>
      <MessageForm etat={etat} id={id} />
    </form>
  );
}
