'use client';

import { useTransition } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';

/**
 * Une page que le serveur n'a pas pu préparer (app/error.tsx, app/mon-espace/error.tsx). « Réessayer » la redemande sans
 * quitter l'écran. Le code vient de Next.js : il retrouve l'erreur dans le journal du serveur et ne dit rien de plus.
 */
export function PageEnErreur({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  const [enCours, demarrer] = useTransition();
  const code = error instanceof Error && 'digest' in error ? String(error.digest) : null;
  return (
    <section className="sec">
      <div className="wrap--narrow">
        <div role="alert">
          <p className="kicker">{t('error.kicker')}</p>
          <h1 className="h1-page" style={{ marginTop: 16 }}>
            {t('error.title')}
          </h1>
          <p className="lead" style={{ marginTop: 18 }}>
            {t('error.text')}
          </p>
        </div>
        <div className="btn-row" style={{ marginTop: 28 }}>
          <button type="button" className="btn btn--primary" disabled={enCours} onClick={() => demarrer(() => retry())}>
            {enCours ? t('error.retrying') : t('error.retry')}
          </button>
          <Lien className="btn btn--ghost" href="/contact">
            {t('error.contact')}
          </Lien>
        </div>
        {code ? (
          <p className="fine" style={{ marginTop: 18 }}>
            {t('error.code', { code })}
          </p>
        ) : null}
      </div>
    </section>
  );
}
