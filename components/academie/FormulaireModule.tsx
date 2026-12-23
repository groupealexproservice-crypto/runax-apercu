'use client';

import { useActionState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { marquerModuleLu } from '@/lib/actions/academie';
import { textesCoureur } from '@/lib/i18n/textes/coureur';

/** Enregistre la lecture d'un module. Le bouton disparaît quand le serveur confirme. */
export function FormulaireModule({ moduleId }: { moduleId: string }) {
  const [etat, action, enCours] = useActionState(marquerModuleLu, {});
  const t = textesCoureur[useLangue()].academie;
  return (
    <form action={action} className="module-action">
      <input type="hidden" name="module" value={moduleId} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {enCours ? t.enregistrement : t.marquerLu}
      </button>
      {etat.message ? (
        <p className="small" role={etat.reussi ? 'status' : 'alert'}>
          {etat.message}
        </p>
      ) : null}
    </form>
  );
}
