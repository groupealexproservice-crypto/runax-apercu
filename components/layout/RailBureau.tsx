'use client';

import { usePathname } from 'next/navigation';
import { Lien, useT } from '@/components/i18n/Langue';
import { langueDuChemin } from '@/lib/i18n/locales';
import type { MessageKey } from '@/lib/i18n/messages';

const liens: { href: string; cle: MessageKey }[] = [
  { href: '/', cle: 'nav.home' },
  { href: '/espaces', cle: 'nav.spaces' },
  { href: '/apprendre', cle: 'nav.learn' },
  { href: '/entrainement', cle: 'nav.train' },
  { href: '/outils', cle: 'nav.tools' },
  { href: '/sante', cle: 'nav.health' },
  { href: '/communaute', cle: 'nav.community' },
  { href: '/abonnement', cle: 'nav.subscription' },
];

function estActif(chemin: string, href: string): boolean {
  const { page } = langueDuChemin(chemin);
  if (href === '/') return page === '/';
  return page === href || page.startsWith(`${href}/`);
}

/**
 * Menu latéral des pages publiques, à partir de 1024 px. Les pages membres gardent leur propre colonne
 * (`MiseEnPageMembre`) : ce rail se retire dès qu’un espace membre est dans la page. Sous 1024 px, l’en-tête reste
 * la navigation, pour ne pas changer la vue mobile.
 */
export function RailBureau({ publicApercu = false }: { publicApercu?: boolean }) {
  const chemin = usePathname();
  const t = useT();
  const visibles = publicApercu ? liens.filter((lien) => lien.href === '/espaces') : liens;
  return (
    <nav className="bureau__rail" aria-label={t('a11y.desktopNav')}>
      <p className="bureau__rail-titre">{t('nav.spaces')}</p>
      <ul>
        {visibles.map((lien) => (
          <li key={lien.href}>
            <Lien href={lien.href} aria-current={estActif(chemin, lien.href) ? 'page' : undefined}>
              {t(lien.cle)}
            </Lien>
          </li>
        ))}
      </ul>
    </nav>
  );
}
