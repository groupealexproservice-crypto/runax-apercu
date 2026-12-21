'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { annulerMonChangementAdresse } from '@/lib/actions/securite';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/** Bouton dans la langue de la page (lib/i18n/textes/reglages.ts) ; la réponse de l'action suit la même langue. */
export function FormulaireAnnulationChangementAdresse() {
  const [etat, action, enCours] = useActionState(annulerMonChangementAdresse, {});
  const id = useId();
  const t = textesReglages[useLangue()].annulation;

  return (
    <form action={action} className="form">
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
    </form>
  );
}
