'use client';

import { useActionState, useId } from 'react';
import { useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { seConnecter } from '@/lib/actions/compte';
import { LONGUEUR_SAISIE_CODE } from '@/lib/domain/saisie-code';

export function FormulaireConnexion({ suite }: { suite: string }) {
  const [etat, action, enCours] = useActionState(seConnecter, {});
  const t = useT();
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
        label={t('account.fields.email')}
        defaut={v.courriel ?? ''}
        erreur={e.courriel}
        requis
        autoComplete="email"
      />
      {etat.etape === 'second-facteur' ? (
        <ChampTexte
          id={`${id}-code`}
          nom="code"
          label={t('account.signIn.codeLabel')}
          erreur={e.code}
          requis
          autoComplete="one-time-code"
          inputMode="text"
          maxLength={LONGUEUR_SAISIE_CODE}
        />
      ) : (
        <ChampTexte
          id={`${id}-motdepasse`}
          nom="motDePasse"
          type="password"
          label={t('account.fields.password')}
          erreur={e.motDePasse}
          requis
          autoComplete="current-password"
        />
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours
            ? etat.etape === 'second-facteur'
              ? t('account.signIn.codePending')
              : t('account.signIn.pending')
            : etat.etape === 'second-facteur'
              ? t('account.signIn.codeSubmit')
              : t('account.signIn.submit')}
        </button>
      </div>
    </form>
  );
}
