'use client';

import { useActionState, useId } from 'react';
import { useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import {
  activerMonSecondFacteur,
  preparerMonSecondFacteur,
  retirerMonSecondFacteur,
} from '@/lib/actions/second-facteur';
import { LONGUEUR_SAISIE_CODE } from '@/lib/domain/saisie-code';

export function FormulaireSecondFacteur({ etat }: { etat: 'inactif' | 'en-attente' | 'actif' }) {
  const t = useT();
  if (etat === 'actif') return <FormulaireRetrait />;
  return (
    <>
      <p>{etat === 'en-attente' ? t('account.secondFactor.leadPending') : t('account.secondFactor.leadOff')}</p>
      <FormulairePreparation afficherConfirmation={etat !== 'en-attente'} />
      {etat === 'en-attente' ? <FormulaireActivation /> : null}
    </>
  );
}

function FormulairePreparation({ afficherConfirmation }: { afficherConfirmation: boolean }) {
  const [etat, action, enCours] = useActionState(preparerMonSecondFacteur, {});
  const t = useT();
  const id = useId();
  const e = etat.erreurs ?? {};
  return (
    <>
      <form action={action} className="form" noValidate>
        <MessageForm etat={etat} id={`${id}-message`} />
        {etat.enrolement ? null : (
          <>
            <ChampTexte
              id={`${id}-actuel`}
              nom="actuel"
              type="password"
              label={t('account.secondFactor.password')}
              erreur={e.actuel}
              requis
              autoComplete="current-password"
            />
            <div className="btn-row">
              <button type="submit" className="btn btn--primary" disabled={enCours}>
                {enCours ? t('account.secondFactor.starting') : t('account.secondFactor.start')}
              </button>
            </div>
          </>
        )}
      </form>
      {etat.enrolement ? (
        <div className="callout" role="status">
          <p>
            <strong>{t('account.secondFactor.secret')}</strong>
          </p>
          <p>
            <code>{etat.enrolement.secret}</code>
          </p>
          <p>
            <code>{etat.enrolement.uri}</code>
          </p>
          <p>
            <strong>{t('account.secondFactor.codes')}</strong>
          </p>
          <ul>
            {etat.enrolement.codes.map((code) => (
              <li key={code}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {etat.enrolement && afficherConfirmation ? <FormulaireActivation /> : null}
    </>
  );
}

function FormulaireActivation() {
  const [etat, action, enCours] = useActionState(activerMonSecondFacteur, {});
  const t = useT();
  const id = useId();
  const e = etat.erreurs ?? {};
  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-code`}
        nom="code"
        label={t('account.secondFactor.code')}
        erreur={e.code}
        requis
        autoComplete="one-time-code"
        inputMode="text"
        maxLength={LONGUEUR_SAISIE_CODE}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t('account.secondFactor.confirming') : t('account.secondFactor.confirm')}
        </button>
      </div>
    </form>
  );
}

function FormulaireRetrait() {
  const [etat, action, enCours] = useActionState(retirerMonSecondFacteur, {});
  const t = useT();
  const id = useId();
  return (
    <form key={etat.reussi ? 'retire' : 'actif'} action={action} className="form" noValidate>
      <p>{t('account.secondFactor.leadOn')}</p>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-actuel`}
        nom="actuel"
        type="password"
        label={t('account.secondFactor.password')}
        requis
        autoComplete="current-password"
      />
      <ChampTexte
        id={`${id}-code`}
        nom="code"
        label={t('account.secondFactor.code')}
        requis
        autoComplete="one-time-code"
        inputMode="text"
        maxLength={LONGUEUR_SAISIE_CODE}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? t('account.secondFactor.disabling') : t('account.secondFactor.disable')}
        </button>
      </div>
    </form>
  );
}
