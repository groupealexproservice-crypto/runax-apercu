'use client';

import { useActionState, useId } from 'react';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { posterMessage } from '@/lib/actions/messages';
import { MESSAGE_MAX } from '@/lib/domain/messages-coach';

export function FormulaireMessage({
  correspondant,
  athleteId,
  coachId,
}: {
  correspondant: string;
  athleteId?: string;
  coachId?: string;
}) {
  const [etat, action, enCours] = useActionState(posterMessage, {});
  const id = useId();
  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="correspondant" value={correspondant} />
      {athleteId && coachId ? (
        <>
          <input type="hidden" name="athlete" value={athleteId} />
          <input type="hidden" name="coach" value={coachId} />
        </>
      ) : null}
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampZone
        id={`${id}-texte`}
        nom="texte"
        label="Message"
        defaut={etat.valeurs?.texte ?? ''}
        erreur={etat.erreurs?.texte}
        maxLength={MESSAGE_MAX}
        rows={4}
        requis
      />
      <button type="submit" className="btn btn--primary" disabled={enCours}>
        {enCours ? 'Envoi…' : 'Envoyer'}
      </button>
    </form>
  );
}
