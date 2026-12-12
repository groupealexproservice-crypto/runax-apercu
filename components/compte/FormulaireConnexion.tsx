'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { seConnecter } from '@/lib/actions/compte';

export function FormulaireConnexion({ suite }: { suite: string }) {
  const [etat, action, enCours] = useActionState(seConnecter, {});
  const id = useId();
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="suite" value={suite} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-courriel`}
        nom="courriel"
        type="email"
        label="Courriel"
        defaut={v.courriel ?? ''}
        erreur={e.courriel}
        requis
        autoComplete="email"
      />
      <ChampTexte
        id={`${id}-motdepasse`}
        nom="motDePasse"
        type="password"
        label="Mot de passe"
        requis
        autoComplete="current-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Connexion…' : 'Se connecter'}
        </button>
      </div>
    </form>
  );
}
