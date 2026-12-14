'use client';

import { usePagePublique, useT } from '@/components/i18n/Langue';
import { intlLocale } from '@/lib/i18n/locales';
import { sitePages } from '@/lib/navigation';

/**
 * Sur la page 404 d'une autre langue : si l'adresse demandée correspond à une page française connue (carte du site),
 * lien vers elle, chargée en entier. Sinon, une simple mention : la page n'est peut-être pas encore traduite.
 */
export function LienVersionFrancaise() {
  const { page } = usePagePublique();
  const t = useT();
  const connue = sitePages.some((p) => p.href === page);
  return (
    <p style={{ marginTop: 12 }}>
      {t('notFound.notTranslated')}
      {connue ? (
        <>
          {' '}
          <a href={page} hrefLang={intlLocale.fr} className="link-arrow">
            {t('notFound.readInFrench')}
          </a>
        </>
      ) : null}
    </p>
  );
}
