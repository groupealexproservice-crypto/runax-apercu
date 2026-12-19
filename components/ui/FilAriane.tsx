'use client';

import { Lien, useT } from '@/components/i18n/Langue';

export interface Crumb {
  href?: string;
  label: string;
}

/**
 * Fil d'Ariane d'une page. Les liens suivent la langue de la page (Lien) : « Accueil » mène à « /en » sur une page
 * anglaise ; une étape non traduite mène à la page française, signalée comme telle.
 */
export function FilAriane({ crumbs }: { crumbs: Crumb[] }) {
  const t = useT();
  return (
    <nav aria-label={t('a11y.breadcrumb')}>
      <ol className="crumbs">
        {crumbs.map((c, i) => (
          <li key={`${c.label}-${i}`}>
            {c.href ? <Lien href={c.href}>{c.label}</Lien> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
