'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { supprimerMonCompte } from '@/lib/actions/compte';
import { MOT_CONFIRMATION_SUPPRESSION } from '@/lib/domain/comptes';

export function FormulaireSuppression() {
  const [etat, action, enCours] = useActionState(supprimerMonCompte, {});
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-confirmation`}
        nom="confirmation"
        label={`Écrivez ${MOT_CONFIRMATION_SUPPRESSION} pour confirmer`}
        erreur={e.confirmation}
        requis
        autoComplete="off"
        indice="Votre compte, vos sorties, vos commentaires et vos bravos seront effacés. Cette action est définitive."
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? 'Suppression…' : 'Supprimer mon compte'}
        </button>
      </div>
    </form>
  );
}
