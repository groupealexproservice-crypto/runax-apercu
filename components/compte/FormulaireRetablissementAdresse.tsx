'use client';

import { useActionState, useId } from 'react';
import { useT } from '@/components/i18n/Langue';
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
  const t = useT();
  const id = useId();
  const e = etat.erreurs ?? {};

  if (pret && jeton === '') {
    return (
      <p className="form-status form-status--error" role="alert">
        {t('account.incompleteLink.restore')}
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
        indice={t('account.hints.restorePassword', { min: MOT_DE_PASSE_MIN })}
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
          {enCours ? t('account.restore.pending') : t('account.restore.submit')}
        </button>
      </div>
      <p className="small">{t('account.restore.effects')}</p>
    </form>
  );
}
