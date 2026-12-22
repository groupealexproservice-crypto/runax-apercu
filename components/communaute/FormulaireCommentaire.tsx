'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { commenterSortie } from '@/lib/actions/communaute';
import { COMMENTAIRE_MAX } from '@/lib/domain/communaute';
import { remplir } from '@/lib/i18n/remplir';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';

/** Commentaire d'une sortie partagée, dans la langue de la page ; le texte est publié tel qu'écrit. */
export function FormulaireCommentaire({ sortieId }: { sortieId: string }) {
  const [etat, action, enCours] = useActionState(commenterSortie, {});
  const id = useId();
  const t = textesCommunaute[useLangue()].commentaire;

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="sortieId" value={sortieId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampZone
        id={`${id}-texte`}
        nom="texte"
        label={t.label}
        defaut={etat.valeurs?.texte ?? ''}
        erreur={etat.erreurs?.texte}
        requis
        maxLength={COMMENTAIRE_MAX}
        rows={3}
        indice={remplir(t.indice, { max: COMMENTAIRE_MAX })}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
    </form>
  );
}
