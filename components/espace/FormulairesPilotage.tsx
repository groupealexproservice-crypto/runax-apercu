'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { enregistrerPreference, voirRappel } from '@/lib/actions/pilotage';
import { textesPilotage } from '@/lib/i18n/textes/pilotage';

/** Rappel de saisie : la réponse, ou le refus, s'affiche sous le formulaire, dans la langue de la page. */
export function FormulaireRappel({ actif, delaiJours }: { actif: boolean; delaiJours: number }) {
  const [etat, action, enCours] = useActionState(enregistrerPreference, {});
  const id = useId();
  const t = textesPilotage[useLangue()];
  return (
    <form action={action} className="form">
      <p>
        <label>
          <input type="checkbox" name="actif" defaultChecked={actif} /> {t.rappelActif}
        </label>
      </p>
      <p>
        <label htmlFor={`${id}-delai`}>{t.delai}</label>{' '}
        <input id={`${id}-delai`} name="delai" type="number" min={1} max={14} defaultValue={delaiJours} required />
      </p>
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {t.enregistrer}
      </button>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}

export function BoutonRappelLu({ rappelId }: { rappelId: string }) {
  const [etat, action, enCours] = useActionState(voirRappel, {});
  const id = useId();
  const t = textesPilotage[useLangue()];
  return (
    <form action={action}>
      <input type="hidden" name="rappelId" value={rappelId} />
      <button className="btn btn--ghost" type="submit" disabled={enCours}>
        {t.marquerLu}
      </button>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
