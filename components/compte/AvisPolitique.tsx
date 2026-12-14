'use client';

import { Lien, usePagePublique, useT } from '@/components/i18n/Langue';

/**
 * Avis en haut de chaque page pour un compte qui n'a pas accepté la version en vigueur de la politique de
 * confidentialité. Absent de la page du nouvel accord elle-même.
 */
export function AvisPolitique() {
  const { page, adresse } = usePagePublique();
  const t = useT();
  if (page === '/compte/politique') return null;
  return (
    <div className="wrap">
      <p className="callout callout--warn">
        {t('policyNotice.text')}{' '}
        <Lien href={`/compte/politique?suite=${encodeURIComponent(adresse)}`}>{t('policyNotice.link')}</Lien>.
      </p>
    </div>
  );
}
