'use client';

import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Lien, SelecteurLangue, useT } from '@/components/i18n/Langue';
import { BasculeTheme } from '@/components/layout/BasculeTheme';
import { Marque } from '@/components/ui/Marque';
import { seDeconnecter } from '@/lib/actions/compte';
import { ESPACES } from '@/lib/ecosysteme/espaces';
import { langueDuChemin } from '@/lib/i18n/locales';
import type { MessageKey } from '@/lib/i18n/messages';

const liens: { href: string; cle: MessageKey }[] = [
  { href: '/espaces', cle: 'nav.spaces' },
  { href: '/apprendre', cle: 'nav.learn' },
  { href: '/videos', cle: 'nav.videos' },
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

/** `connecte` vient du serveur : la session n'est jamais lue dans le navigateur. */
export function SiteHeader({ connecte }: { connecte: boolean }) {
  const chemin = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const t = useT();
  const langue = langueDuChemin(chemin).langue;

  return (
    <header className={connecte ? 'hdr hdr--connecte' : 'hdr'}>
      <div className="wrap hdr__in">
        <Lien href="/" className="hdr__logo" aria-label={t('a11y.home')}>
          <Marque langue={langue} signature={false} />
        </Lien>

        <nav className="hdr__nav" aria-label={t('a11y.mainNav')}>
          {liens.map((l) => (
            <Lien key={l.href} href={l.href} aria-current={estActif(chemin, l.href) ? 'page' : undefined}>
              {t(l.cle)}
            </Lien>
          ))}
        </nav>

        <div className="hdr__act">
          <SelecteurLangue />
          <BasculeTheme />
          {connecte ? (
            <>
              <Lien className="hdr__link hide-tab" href="/mon-espace">
                {t('nav.mySpace')}
              </Lien>
              <form action={seDeconnecter} className="hdr__form">
                <button type="submit" className="hdr__link hide-tab">
                  {t('nav.signOut')}
                </button>
              </form>
            </>
          ) : (
            <Lien className="hdr__link hide-tab" href="/compte/connexion">
              {t('nav.signIn')}
            </Lien>
          )}
          <Lien className="btn btn--primary btn--sm hide-sm" href="/abonnement">
            {t('nav.subscribe')}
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
      <nav className="hdr__espaces" aria-label={langue === 'en' ? 'BENEX ATHLETIC spaces' : 'Espaces BENEX ATHLETIC'}>
        {ESPACES.map((espace) => (
          <Lien key={espace.id} href={espace.href} aria-current={estActif(chemin, espace.href) ? 'page' : undefined}>
            {espace.titre[langue]}
          </Lien>
        ))}
      </nav>

      <dialog id="menu-m" ref={menu} className="menu-m" aria-label={t('a11y.mainNav')}>
        <div className="wrap">
          <div className="menu-m__top">
            <Marque langue={langue} signature={false} />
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
              {[{ href: '/', cle: 'nav.home' } as const, ...liens].map((l) => (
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
              {ESPACES.map((espace) => (
                <li key={espace.id}>
                  <Lien href={espace.href} onClick={() => menu.current?.close()}>
                    {espace.titre[langue]}
                  </Lien>
                </li>
              ))}
            </ul>
          </nav>
          <div className="menu-m__foot">
            <BasculeTheme />
            <Lien className="btn btn--primary btn--block" href="/abonnement" onClick={() => menu.current?.close()}>
              {t('nav.subscribe')}
            </Lien>
            {connecte ? (
              <>
                <Lien className="btn btn--ghost btn--block" href="/mon-espace" onClick={() => menu.current?.close()}>
                  {t('nav.mySpace')}
                </Lien>
                <form action={seDeconnecter}>
                  <button type="submit" className="btn btn--ghost btn--block">
                    {t('nav.signOut')}
                  </button>
                </form>
              </>
            ) : (
              <Lien
                className="btn btn--ghost btn--block"
                href="/compte/connexion"
                onClick={() => menu.current?.close()}
              >
                {t('nav.signIn')}
              </Lien>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}
