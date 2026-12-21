'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { renvoyerMaConfirmation } from '@/lib/actions/securite';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/** Bouton dans la langue de la page (lib/i18n/textes/reglages.ts), sauf libellé donné ; la réponse suit la même langue. */
export function FormulaireRenvoiConfirmation({ libelle }: { libelle?: string }) {
  const [etat, action, enCours] = useActionState(renvoyerMaConfirmation, {});
  const id = useId();
  const t = textesReglages[useLangue()].renvoi;

  return (
    <form action={action} className="form">
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? t.enCours : (libelle ?? t.bouton)}
        </button>
      </div>
    </form>
  );
}
