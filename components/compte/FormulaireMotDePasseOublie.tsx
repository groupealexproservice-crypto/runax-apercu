'use client';

import { useActionState, useId } from 'react';
import { useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { demanderLienReinitialisation } from '@/lib/actions/securite';

export function FormulaireMotDePasseOublie() {
  const [etat, action, enCours] = useActionState(demanderLienReinitialisation, {});
  const t = useT();
  const id = useId();
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-courriel`}
        nom="courriel"
        type="email"
        label={t('account.fields.accountEmail')}
        defaut={v.courriel ?? ''}
        erreur={e.courriel}
        requis
        autoComplete="email"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t('account.forgot.pending') : t('account.forgot.submit')}
        </button>
      </div>
    </form>
  );
}
