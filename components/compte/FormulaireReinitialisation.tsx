'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { reinitialiser } from '@/lib/actions/securite';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';
import { useJetonDuLien } from './jeton-du-lien';

export function FormulaireReinitialisation() {
  const [etat, action, enCours] = useActionState(reinitialiser, {});
  const { jeton, pret } = useJetonDuLien();
  const id = useId();
  const e = etat.erreurs ?? {};

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        Ce lien est incomplet. Ouvrez le lien tel qu’il figure dans le courriel reçu, ou{' '}
        <Link href="/compte/mot-de-passe-oublie">demandez un nouveau lien</Link>.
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
        indice={`${MOT_DE_PASSE_MIN} caractères minimum. Une phrase de passe est plus sûre qu’un mot court.`}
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
          {enCours ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
        </button>
      </div>
      <p className="small">Toutes vos sessions ouvertes seront fermées. Vous vous reconnecterez ensuite.</p>
    </form>
  );
}
