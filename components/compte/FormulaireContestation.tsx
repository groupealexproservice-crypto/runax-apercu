'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { contesterUneDecision } from '@/lib/actions/moderation';
import { CONTESTATION_MAX } from '@/lib/domain/moderation';
import { textesModeration } from '@/lib/i18n/textes/moderation';

/** Contestation d'une décision de modération par l'auteur du contenu, une seule fois par décision. */
export function FormulaireContestation({ decisionId }: { decisionId: string }) {
  const [etat, action, enCours] = useActionState(contesterUneDecision, {});
  const id = useId();
  const t = textesModeration[useLangue()].formulaire;
  const e = etat.erreurs ?? {};
  if (etat.reussi) return <MessageForm etat={etat} id={`${id}-message`} />;

  return (
    <details className="signalement">
      <summary>{t.resume}</summary>
      <form action={action} className="form" noValidate>
        <input type="hidden" name="decisionId" value={decisionId} />
        <MessageForm etat={etat} id={`${id}-message`} />
        <ChampZone
          id={`${id}-texte`}
          nom="texte"
          label={t.label}
          indice={t.indice}
          defaut={etat.valeurs?.texte ?? ''}
          erreur={e.texte}
          maxLength={CONTESTATION_MAX}
          rows={4}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
            {enCours ? t.enCours : t.bouton}
          </button>
        </div>
      </form>
    </details>
  );
}
