'use client';

import { Lien, useLangue, usePagePublique } from '@/components/i18n/Langue';
import { textesLab } from '@/lib/i18n/textes/lab';

const PAGES = [
  { href: '/mon-espace/lab', cle: 'profil' },
  { href: '/mon-espace/performance', cle: 'charge' },
  { href: '/mon-espace/lab/mesures', cle: 'mesures' },
  { href: '/mon-espace/lab/comparer', cle: 'comparer' },
  { href: '/mon-espace/lab/blocs', cle: 'blocs' },
  { href: '/mon-espace/lab/rapports', cle: 'rapports' },
] as const;

/** Pages du Lab, sous le titre de chacune. La page Charge, plus ancienne, en fait partie. */
export function NavigationLab() {
  const t = textesLab[useLangue()].menu;
  const { page } = usePagePublique();
  return (
    <nav aria-label={t.nom} className="nav-lab">
      <ul>
        {PAGES.map(({ href, cle }) => (
          <li key={href}>
            <Lien
              href={href}
              aria-current={
                page === href ? 'page' : href !== '/mon-espace/lab' && page.startsWith(`${href}/`) ? 'true' : undefined
              }
            >
              {t[cle]}
            </Lien>
          </li>
        ))}
      </ul>
    </nav>
  );
}
