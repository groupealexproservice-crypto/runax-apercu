'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { accorderRole } from '@/lib/actions/coaching';

/** L'équipe accorde le rôle coach à un compte existant. Le rôle n'est jamais accordé à l'inscription. */
export function FormulaireRoleCoach() {
  const [etat, action, enCours] = useActionState(accorderRole, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label="Pseudo du compte"
        requis
        maxLength={24}
        autoComplete="off"
        indice="Le compte doit déjà exister. Le rôle n’est jamais accordé à l’inscription."
        defaut={etat.valeurs?.pseudo}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
          Accorder le rôle coach
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
