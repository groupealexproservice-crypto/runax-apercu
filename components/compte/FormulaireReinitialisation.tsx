'use client';

import { useActionState, useId } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { reinitialiser } from '@/lib/actions/securite';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';
import { useJetonDuLien } from './jeton-du-lien';

export function FormulaireReinitialisation() {
  const [etat, action, enCours] = useActionState(reinitialiser, {});
  const { jeton, pret } = useJetonDuLien();
  const t = useT();
  const id = useId();
  const e = etat.erreurs ?? {};

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        {texteRiche(t('account.incompleteLink.reset'), {
          forgot: (texte) => <Lien href="/compte/mot-de-passe-oublie">{texte}</Lien>,
        })}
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
        label={t('account.fields.newPassword')}
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={t('account.hints.newPassword', { min: MOT_DE_PASSE_MIN })}
      />
      <ChampTexte
        id={`${id}-confirmation`}
        nom="confirmation"
        type="password"
        label={t('account.fields.confirmNewPassword')}
        erreur={e.confirmation}
        requis
        autoComplete="new-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || !pret}>
          {enCours ? t('account.reset.pending') : t('account.reset.submit')}
        </button>
      </div>
      <p className="small">{t('account.reset.sessionsClosed')}</p>
    </form>
  );
}
