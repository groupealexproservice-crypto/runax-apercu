'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { demanderMonChangementAdresse } from '@/lib/actions/securite';

/**
 * Demande de changement d'adresse : la nouvelle adresse et le mot de passe actuel. `titreId` nomme le formulaire par
 * son titre : la page en compte un autre avec un champ « Mot de passe actuel ».
 */
export function FormulaireChangementAdresse({ titreId }: { titreId: string }) {
  const [etat, action, enCours] = useActionState(demanderMonChangementAdresse, {});
  const id = useId();
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    // La clé change après un succès : le mot de passe saisi ne reste pas dans le champ.
    <form key={etat.reussi ? 'fait' : 'saisie'} action={action} className="form" aria-labelledby={titreId} noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-nouvelle`}
        nom="nouvelle"
        type="email"
        label="Nouvelle adresse courriel"
        defaut={etat.reussi ? '' : (v.nouvelle ?? '')}
        erreur={e.nouvelle}
        requis
        autoComplete="email"
      />
      <ChampTexte
        id={`${id}-mot-de-passe`}
        nom="motDePasse"
        type="password"
        label="Mot de passe actuel"
        erreur={e.motDePasse}
        requis
        autoComplete="current-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Envoi du lien…' : 'Recevoir un lien à cette adresse'}
        </button>
      </div>
      <p className="small">
        Votre adresse actuelle reste celle du compte jusqu’à ce que vous ouvriez le lien reçu à la nouvelle adresse. Un
        avis part ensuite vers l’ancienne, avec un lien valable 7 jours qui permet de la rétablir si ce changement
        n’était pas le vôtre.
      </p>
    </form>
  );
}
