'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { proposerAffectationEquipe } from '@/lib/actions/coaching';

/** L'équipe propose à une athlète un coach. La proposition attend l'accord de l'athlète. */
export function FormulaireAffectation() {
  const [etat, action, enCours] = useActionState(proposerAffectationEquipe, {});
  const id = useId();

  return (
    <form action={action} className="form">
      <ChampTexte
        id={`${id}-coach`}
        nom="coachPseudo"
        label="Pseudo du coach"
        requis
        maxLength={24}
        autoComplete="off"
        defaut={etat.valeurs?.coachPseudo}
      />
      <ChampTexte
        id={`${id}-athlete`}
        nom="athletePseudo"
        label="Pseudo de l’athlète"
        requis
        maxLength={24}
        autoComplete="off"
        defaut={etat.valeurs?.athletePseudo}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enCours}>
          Proposer l’affectation
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
