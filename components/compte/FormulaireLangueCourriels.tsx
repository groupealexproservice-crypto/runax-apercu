'use client';

import { useActionState, useId } from 'react';
import { ChampChoix, MessageForm } from '@/components/ui/Champs';
import { choisirLangueCourriels } from '@/lib/actions/securite';

const LANGUES = [
  { valeur: 'fr', libelle: 'Français' },
  { valeur: 'en', libelle: 'English (anglais)' },
] as const;

export function FormulaireLangueCourriels({ langue }: { langue: string }) {
  const [etat, action, enCours] = useActionState(choisirLangueCourriels, {});
  const id = useId();

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampChoix
        id={`${id}-langue`}
        nom="langue"
        label="Langue des courriels du compte"
        defaut={etat.valeurs?.langue ?? langue}
        options={LANGUES}
        indice="Confirmation d’adresse, lien de réinitialisation et avis de changement du mot de passe. Les pages du site restent en français pour l’instant."
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer la langue'}
        </button>
      </div>
    </form>
  );
}
