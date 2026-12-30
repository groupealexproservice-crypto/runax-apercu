'use client';

import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Lien, SelecteurLangue, useLangue, useT } from '@/components/i18n/Langue';
import { BasculeTheme } from '@/components/layout/BasculeTheme';
import { Marque } from '@/components/ui/Marque';
import { seDeconnecter } from '@/lib/actions/compte';
import { langueDuChemin } from '@/lib/i18n/locales';
import type { MessageKey } from '@/lib/i18n/messages';

/** La vidéothèque, encore vide, se trouve dans Apprendre et au pied de page. */
const liens: { href: string; cle: MessageKey }[] = [
  { href: '/espaces', cle: 'nav.spaces' },
  { href: '/apprendre', cle: 'nav.learn' },
  { href: '/entrainement', cle: 'nav.train' },
  { href: '/outils', cle: 'nav.tools' },
  { href: '/sante', cle: 'nav.health' },
  { href: '/communaute', cle: 'nav.community' },
  { href: '/abonnement', cle: 'nav.subscription' },
];

/** `chemin` peut porter le préfixe de langue (« /en/outils ») : la comparaison se fait sur la page française. */
function estActif(chemin: string, href: string): boolean {
  const { page } = langueDuChemin(chemin);
  if (href === '/') return page === '/';
  return page === href || page.startsWith(`${href}/`);
}

/**
 * `connecte` vient du serveur : la session n'est jamais lue dans le navigateur. Un seul bouton plein, l'action utile à
 * chacun : créer son compte, ou rouvrir son espace.
 */
export function SiteHeader({ connecte, publicApercu = false }: { connecte: boolean; publicApercu?: boolean }) {
  const chemin = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const t = useT();
  const langue = useLangue();
  const action: { href: string; cle: MessageKey } = publicApercu
    ? { href: '/espaces', cle: 'nav.spaces' }
    : connecte
      ? { href: '/mon-espace', cle: 'nav.mySpace' }
      : { href: '/compte/inscription', cle: 'nav.signUp' };

  return (
    <header className="hdr">
      <div className="wrap hdr__in">
        <Lien href="/" className="hdr__logo" aria-label={t('a11y.home')}>
          <Marque muet />
        </Lien>

        <nav className="hdr__nav" aria-label={t('a11y.mainNav')}>
          {liens
            .filter((l) => !publicApercu || l.href === '/espaces')
            .map((l) => (
              <Lien key={l.href} href={l.href} aria-current={estActif(chemin, l.href) ? 'page' : undefined}>
                {t(l.cle)}
              </Lien>
            ))}
        </nav>

        <div className="hdr__act">
          <SelecteurLangue />
          <BasculeTheme className="theme-bascule hide-sm" />
          {connecte ? (
            <form action={seDeconnecter} className="hdr__form">
              <button type="submit" className="hdr__link hide-tab">
                {t('nav.signOut')}
              </button>
            </form>
          ) : (
            <Lien className="hdr__link hide-tab" href="/compte/connexion">
              {publicApercu ? (langue === 'fr' ? 'Accès privé' : 'Private access') : t('nav.signIn')}
            </Lien>
          )}
          <Lien
            className="btn btn--primary btn--sm hide-sm"
            href={action.href}
            aria-current={estActif(chemin, action.href) ? 'page' : undefined}
          >
            {t(action.cle)}
          </Lien>
          <button
            type="button"
            className="burger"
            aria-label={t('a11y.openMenu')}
            aria-controls="menu-m"
            onClick={() => menu.current?.showModal()}
          >
            <i />
            <i />
          </button>
        </div>
      </div>
      <dialog id="menu-m" ref={menu} className="menu-m" aria-label={t('a11y.mainNav')}>
        <div className="wrap">
          <div className="menu-m__top">
            <Marque />
            <button
              type="button"
              className="menu-m__close"
              aria-label={t('a11y.closeMenu')}
              onClick={() => menu.current?.close()}
            >
              ×
            </button>
          </div>
          <nav aria-label={t('a11y.mainNav')}>
            <ul>
              {[
                { href: '/', cle: 'nav.home' } as const,
                ...liens.filter((l) => !publicApercu || l.href === '/espaces'),
              ].map((l) => (
                <li key={l.href}>
                  <Lien
                    href={l.href}
                    onClick={() => menu.current?.close()}
                    aria-current={estActif(chemin, l.href) ? 'page' : undefined}
                  >
                    {t(l.cle)}
                  </Lien>
                </li>
              ))}
            </ul>
          </nav>
          <div className="menu-m__foot">
            <Lien className="btn btn--primary btn--block" href={action.href} onClick={() => menu.current?.close()}>
              {t(action.cle)}
            </Lien>
            {connecte ? (
              // Le menu se referme avec le geste : la page qui suit resterait cachée dessous.
              <form action={seDeconnecter} onSubmit={() => menu.current?.close()}>
                <button type="submit" className="btn btn--ghost btn--block">
                  {t('nav.signOut')}
                </button>
              </form>
            ) : (
              <Lien
                className="btn btn--ghost btn--block"
                href="/compte/connexion"
                onClick={() => menu.current?.close()}
              >
                {publicApercu ? (langue === 'fr' ? 'Accès privé' : 'Private access') : t('nav.signIn')}
              </Lien>
            )}
            <BasculeTheme texte className="theme-bascule theme-bascule--texte" />
          </div>
        </div>
      </dialog>
    </header>
  );
}
