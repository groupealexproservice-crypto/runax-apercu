'use client';

import { useActionState, useId } from 'react';
import { BoutonDeGeste } from '@/components/ui/BoutonDeGeste';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { demanderCoach, supprimerMemoireCoach } from '@/lib/actions/intelligence';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { useLangue } from '@/components/i18n/Langue';

export function FormulaireCoachIa() {
  const [etat, action, enCours] = useActionState(demanderCoach, {});
  const id = useId();
  const t = textesIntelligence[useLangue()];
  return (
    <form action={action} className="form" noValidate>
      <ChampTexte
        id={`${id}-question`}
        nom="question"
        label={t.question}
        defaut={etat.valeurs?.question ?? ''}
        maxLength={400}
        requis
      />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {t.envoyer}
      </button>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}

export function BoutonEffacerMemoire() {
  const t = textesIntelligence[useLangue()];
  return (
    <BoutonDeGeste action={supprimerMemoireCoach} className="btn btn--ghost">
      {t.effacer}
    </BoutonDeGeste>
  );
}
