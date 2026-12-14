'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { retablirMonAncienneAdresse } from '@/lib/actions/securite';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';
import { useJetonDuLien } from './jeton-du-lien';

/**
 * « Ce n'était pas moi » : rétablir l'ancienne adresse depuis le lien de l'avis reçu après un changement, en
 * choisissant un nouveau mot de passe (l'auteur du changement connaissait l'ancien).
 */
export function FormulaireRetablissementAdresse() {
  const [etat, action, enCours] = useActionState(retablirMonAncienneAdresse, {});
  const { jeton, pret } = useJetonDuLien();
  const id = useId();
  const e = etat.erreurs ?? {};

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        Ce lien est incomplet. Ouvrez le lien tel qu’il figure dans le courriel reçu à votre ancienne adresse.
      </p>
    );
  }

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="jeton" value={jeton} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-motdepasse`}
        nom="motDePasse"
        type="password"
        label="Nouveau mot de passe"
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={`${MOT_DE_PASSE_MIN} caractères minimum. Choisissez-en un que la personne qui a changé l’adresse ne peut pas deviner.`}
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
        <button type="submit" className="btn btn--primary" disabled={enCours || !pret}>
          {enCours ? 'Rétablissement…' : 'Rétablir mon adresse'}
        </button>
      </div>
      <p className="small">
        Le compte reprend l’adresse qui a reçu ce lien, le changement d’adresse en cours est annulé et toutes les
        sessions ouvertes sont fermées. Vous vous reconnecterez ensuite avec cette adresse et ce mot de passe.
      </p>
    </form>
  );
}
