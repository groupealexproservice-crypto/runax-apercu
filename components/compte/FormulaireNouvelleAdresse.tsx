'use client';

import { useActionState, useId } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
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
  const t = useT();
  const id = useId();

  if (etat.reussi) {
    return (
      <>
        <MessageForm etat={etat} id={`${id}-message`} />
        <p>
          <Lien className="btn btn--primary" href="/mon-espace/securite">
            {t('account.newAddress.seeSecurity')}
          </Lien>
        </p>
      </>
    );
  }

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        {texteRiche(t('account.incompleteLink.newAddress'), {
          security: (texte) => <Lien href="/mon-espace/securite">{texte}</Lien>,
        })}
      </p>
    );
  }

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="jeton" value={jeton} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || !pret}>
          {enCours ? t('account.newAddress.pending') : t('account.newAddress.submit')}
        </button>
      </div>
    </form>
  );
}
