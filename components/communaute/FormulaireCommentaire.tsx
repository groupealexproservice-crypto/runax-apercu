'use client';

import { useActionState, useId } from 'react';
import { ChampZone, MessageForm } from '@/components/ui/Champs';
import { commenterSortie } from '@/lib/actions/communaute';
import { COMMENTAIRE_MAX } from '@/lib/domain/communaute';

export function FormulaireCommentaire({ sortieId }: { sortieId: string }) {
  const [etat, action, enCours] = useActionState(commenterSortie, {});
  const id = useId();

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="sortieId" value={sortieId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampZone
        id={`${id}-texte`}
        nom="texte"
        label="Votre commentaire"
        defaut={etat.valeurs?.texte ?? ''}
        erreur={etat.erreurs?.texte}
        requis
        maxLength={COMMENTAIRE_MAX}
        rows={3}
        indice={`${COMMENTAIRE_MAX} caractères au maximum. Restez respectueux : les commentaires blessants sont retirés.`}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Publication…' : 'Publier le commentaire'}
        </button>
      </div>
    </form>
  );
}
