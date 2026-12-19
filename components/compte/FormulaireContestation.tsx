'use client';

import { useActionState, useId } from 'react';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { contesterUneDecision } from '@/lib/actions/moderation';
import { CONTESTATION_MAX } from '@/lib/domain/moderation';

/** Contestation d'une décision de modération par l'auteur du contenu, une seule fois par décision. */
export function FormulaireContestation({ decisionId }: { decisionId: string }) {
  const [etat, action, enCours] = useActionState(contesterUneDecision, {});
  const id = useId();
  const e = etat.erreurs ?? {};
  if (etat.reussi) return <MessageForm etat={etat} id={`${id}-message`} />;

  return (
    <details className="signalement">
      <summary>Contester cette décision</summary>
      <form action={action} className="form" noValidate>
        <input type="hidden" name="decisionId" value={decisionId} />
        <MessageForm etat={etat} id={`${id}-message`} />
        <ChampZone
          id={`${id}-texte`}
          nom="texte"
          label="Pourquoi contestez-vous cette décision ?"
          indice="Une personne de l’équipe BENEX ATHLETIC réexamine le contenu et vous répond sur cette page. Vous ne pouvez contester qu’une fois."
          defaut={etat.valeurs?.texte ?? ''}
          erreur={e.texte}
          maxLength={CONTESTATION_MAX}
          rows={4}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
            {enCours ? 'Envoi…' : 'Envoyer la contestation'}
          </button>
        </div>
      </form>
    </details>
  );
}
