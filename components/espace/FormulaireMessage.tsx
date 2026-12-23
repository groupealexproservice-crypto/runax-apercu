'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { posterMessage } from '@/lib/actions/messages';
import { MESSAGE_MAX } from '@/lib/domain/messages-coach';
import { textesMessagesCoach } from '@/lib/i18n/textes/messages-coach';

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
  const t = textesMessagesCoach[useLangue()].formulaire;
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
        label={t.message}
        defaut={etat.valeurs?.texte ?? ''}
        erreur={etat.erreurs?.texte}
        maxLength={MESSAGE_MAX}
        rows={4}
        requis
      />
      <button type="submit" className="btn btn--primary" disabled={enCours}>
        {enCours ? t.envoi : t.envoyer}
      </button>
    </form>
  );
}
