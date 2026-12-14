'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { confirmerMaNouvelleAdresse } from '@/lib/actions/securite';
import { useJetonDuLien } from './jeton-du-lien';

/**
 * Confirmation de la nouvelle adresse par un bouton, pas à l'ouverture de la page : les logiciels qui inspectent les
 * liens des courriels les ouvrent parfois d'eux-mêmes, et ne doivent pas changer l'adresse à la place de la personne.
 */
export function FormulaireNouvelleAdresse() {
  const [etat, action, enCours] = useActionState(confirmerMaNouvelleAdresse, {});
  const { jeton, pret } = useJetonDuLien();
  const id = useId();

  if (etat.reussi) {
    return (
      <>
        <MessageForm etat={etat} id={`${id}-message`} />
        <p>
          <Link className="btn btn--primary" href="/mon-espace/securite">
            Voir la sécurité du compte
          </Link>
        </p>
      </>
    );
  }

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        Ce lien est incomplet. Ouvrez le lien tel qu’il figure dans le courriel reçu, ou refaites la demande depuis{' '}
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
          {enCours ? 'Confirmation…' : 'Confirmer ma nouvelle adresse'}
        </button>
      </div>
    </form>
  );
}
