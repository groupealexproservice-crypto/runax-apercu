'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';
import { textesSocial } from '@/lib/i18n/textes/social';

/**
 * Suppression par la personne qui a créé le contenu, en deux gestes comme pour une sortie ou un plan : le volet s'ouvre
 * sur l'avertissement, puis le bouton supprime.
 */
export function BoutonSuppression({
  action,
  champ,
  id,
  titre,
  avertissement,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  champ: 'clubId' | 'challengeId' | 'evenementId';
  id: string;
  titre: string;
  avertissement: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const idAvertissement = useId();
  const t = textesSocial[useLangue()];
  return (
    <details className="signalement">
      <summary>{titre}</summary>
      <form action={envoyer} className="form">
        <input type="hidden" name={champ} value={id} />
        <p className="field__hint" id={idAvertissement}>
          {avertissement}
        </p>
        <MessageForm etat={etat} id={`${idAvertissement}-message`} />
        <div className="btn-row">
          <button className="btn btn--ghost" type="submit" disabled={enCours} aria-describedby={idAvertissement}>
            {t.supprimerBouton}
          </button>
        </div>
      </form>
    </details>
  );
}
