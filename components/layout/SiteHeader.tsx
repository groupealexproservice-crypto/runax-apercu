'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Logo } from '@/components/ui/Logo';
import { seDeconnecter } from '@/lib/actions/compte';
import { getT } from '@/lib/i18n/messages';

const t = getT('fr');

const liens: { href: string; label: string }[] = [
  { href: '/apprendre', label: t('nav.learn') },
  { href: '/videos', label: t('nav.videos') },
  { href: '/entrainement', label: t('nav.train') },
  { href: '/outils', label: t('nav.tools') },
  { href: '/sante', label: t('nav.health') },
  { href: '/communaute', label: t('nav.community') },
  { href: '/abonnement', label: t('nav.subscription') },
];

function estActif(chemin: string, href: string): boolean {
  if (href === '/') return chemin === '/';
  return chemin === href || chemin.startsWith(`${href}/`);
}

/** `connecte` vient du serveur : la session n'est jamais lue dans le navigateur. */
export function SiteHeader({ connecte }: { connecte: boolean }) {
  const chemin = usePathname();
  const menu = useRef<HTMLDialogElement>(null);

  return (
    <header className={connecte ? 'hdr hdr--connecte' : 'hdr'}>
      <div className="wrap hdr__in">
        <Link href="/" className="hdr__logo" aria-label={t('a11y.home')}>
          <Logo width={140} alt="RUNAX" />
        </Link>

        <nav className="hdr__nav" aria-label={t('a11y.mainNav')}>
          {liens.map((l) => (
            <Link key={l.href} href={l.href} aria-current={estActif(chemin, l.href) ? 'page' : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hdr__act">
          <span className="lang-sw" aria-label={t('nav.languageLabel')}>
            <strong>FR</strong>
            <span aria-hidden="true">·</span>
            <span title="Bientôt">EN</span>
          </span>
          {connecte ? (
            <>
              <Link className="hdr__link hide-tab" href="/mon-espace">
                {t('nav.mySpace')}
              </Link>
              <form action={seDeconnecter} className="hdr__form">
                <button type="submit" className="hdr__link hide-tab">
                  {t('nav.signOut')}
                </button>
              </form>
            </>
          ) : (
            <Link className="hdr__link hide-tab" href="/compte/connexion">
              {t('nav.signIn')}
            </Link>
          )}
          <Link className="btn btn--primary btn--sm hide-sm" href="/abonnement">
            {t('nav.subscribe')}
          </Link>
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
            <Logo width={118} alt="RUNAX" />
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
              {[{ href: '/', label: t('nav.home') }, ...liens].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => menu.current?.close()}
                    aria-current={estActif(chemin, l.href) ? 'page' : undefined}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="menu-m__foot">
            <Link className="btn btn--primary btn--block" href="/abonnement" onClick={() => menu.current?.close()}>
              {t('nav.subscribe')}
            </Link>
            {connecte ? (
              <>
                <Link className="btn btn--ghost btn--block" href="/mon-espace" onClick={() => menu.current?.close()}>
                  {t('nav.mySpace')}
                </Link>
                <form action={seDeconnecter}>
                  <button type="submit" className="btn btn--ghost btn--block">
                    {t('nav.signOut')}
                  </button>
                </form>
              </>
            ) : (
              <Link
                className="btn btn--ghost btn--block"
                href="/compte/connexion"
                onClick={() => menu.current?.close()}
              >
                {t('nav.signIn')}
              </Link>
            )}
          </div>
        </div>
      </dialog>
    </header>
  );
}
