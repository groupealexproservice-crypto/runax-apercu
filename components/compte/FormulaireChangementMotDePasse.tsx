'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { changerMonMotDePasse } from '@/lib/actions/securite';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';

/** `titreId` nomme le formulaire par son titre : la page en compte un autre avec un champ « Mot de passe actuel ». */
export function FormulaireChangementMotDePasse({ titreId }: { titreId: string }) {
  const [etat, action, enCours] = useActionState(changerMonMotDePasse, {});
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    // La clé change après un succès : les champs de mot de passe se vident.
    <form key={etat.reussi ? 'fait' : 'saisie'} action={action} className="form" aria-labelledby={titreId} noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-actuel`}
        nom="actuel"
        type="password"
        label="Mot de passe actuel"
        erreur={e.actuel}
        requis
        autoComplete="current-password"
      />
      <ChampTexte
        id={`${id}-nouveau`}
        nom="motDePasse"
        type="password"
        label="Nouveau mot de passe"
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={`${MOT_DE_PASSE_MIN} caractères minimum.`}
      />
      <ChampTexte
        id={`${id}-confirmation`}
        nom="confirmation"
        type="password"
        label="Confirmez le nouveau mot de passe"
        erreur={e.confirmation}
        requis
        autoComplete="new-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Modification…' : 'Changer le mot de passe'}
        </button>
      </div>
      <p className="small">Vos autres appareils seront déconnectés. Cet appareil reste connecté.</p>
    </form>
  );
}
