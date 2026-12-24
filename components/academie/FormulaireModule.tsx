'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { marquerModuleLu } from '@/lib/actions/academie';
import { textesCoureur } from '@/lib/i18n/textes/coureur';

/**
 * Enregistre la lecture d'un module. Une fois le module lu, le bouton laisse la place à la réponse du serveur, puis à
 * « Terminé. » aux visites suivantes.
 */
export function FormulaireModule({ moduleId, fait }: { moduleId: string; fait: boolean }) {
  const [etat, action, enCours] = useActionState(marquerModuleLu, {});
  const id = useId();
  const t = textesCoureur[useLangue()].academie;
  const reponse = <MessageForm etat={etat} id={`${id}-message`} />;
  if (fait) return etat.message ? reponse : <p>{t.termine}</p>;
  return (
    <form action={action} className="module-action">
      <input type="hidden" name="module" value={moduleId} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {enCours ? t.enregistrement : t.marquerLu}
      </button>
      {reponse}
    </form>
  );
}
