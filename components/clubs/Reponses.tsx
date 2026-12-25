'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { actionRepondreSortie } from '@/lib/actions/sorties-club';
import { REPONSES_SORTIE, type ReponseSortie } from '@/lib/domain/clubs';
import { textesClubs } from '@/lib/i18n/textes/clubs';

/** Oui, peut-être ou non à une sortie : la réponse en cours reste enfoncée, et se change d'un geste. */
export function Reponses({ evenementId, maReponse }: { evenementId: string; maReponse: ReponseSortie | null }) {
  const [etat, envoyer, enCours] = useActionState(actionRepondreSortie, {});
  const id = useId();
  const t = textesClubs[useLangue()].sortie;
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name="evenementId" value={evenementId} />
      <div className="reponses" role="group" aria-label={t.question} aria-describedby={`${id}-indice`}>
        {REPONSES_SORTIE.map((reponse) => (
          <button
            key={reponse}
            className="reponses__choix"
            type="submit"
            name="reponse"
            value={reponse}
            disabled={enCours}
            aria-pressed={maReponse === reponse}
          >
            {t.reponses[reponse]}
          </button>
        ))}
      </div>
      <p className="field__hint" id={`${id}-indice`}>
        {t.changer}
      </p>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
