'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { confirmerMonAdresse } from '@/lib/actions/securite';
import { useJetonDuLien } from './jeton-du-lien';

/**
 * Confirmation par un bouton, pas à l'ouverture de la page : les logiciels qui inspectent les liens des courriels
 * les ouvrent parfois d'eux-mêmes, et ne doivent pas confirmer une adresse à la place de la personne.
 */
export function FormulaireVerification() {
  const [etat, action, enCours] = useActionState(confirmerMonAdresse, {});
  const { jeton, pret } = useJetonDuLien();
  const id = useId();

  if (etat.reussi) {
    return (
      <>
        <MessageForm etat={etat} id={`${id}-message`} />
        <p>
          <Link className="btn btn--primary" href="/mon-espace">
            Aller à Mon espace
          </Link>
        </p>
      </>
    );
  }

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        Ce lien est incomplet. Ouvrez le lien tel qu’il figure dans le courriel reçu, ou demandez-en un nouveau depuis{' '}
        <Link href="/mon-espace/securite">Mon espace, rubrique Sécurité</Link>.
      </p>
    );
  }

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="jeton" value={jeton} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || !pret}>
          {enCours ? 'Confirmation…' : 'Confirmer mon adresse'}
        </button>
      </div>
    </form>
  );
}
