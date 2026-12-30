'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Fragment,
  createContext,
  useContext,
  useEffect,
  useMemo,
  type AnchorHTMLAttributes,
  type PropsWithChildren,
} from 'react';
import { createPortal } from 'react-dom';
import { defaultLocale, intlLocale, langueDuChemin, localePath, nomsDesLangues, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { cibleDuLien, langueServiePour, pageTraduite } from '@/lib/i18n/pages';

interface ValeurLangue {
  /** Langue de la page affichée, décidée par le serveur (lib/i18n/serveur.ts). */
  langue: Locale;
  /** Langues servies (RUNAX_LANGUES). */
  langues: readonly Locale[];
  navigationComplete?: boolean;
}

const ContexteLangue = createContext<ValeurLangue>({ langue: defaultLocale, langues: [defaultLocale] });

/** Posé par la mise en page racine : les composants du navigateur lisent la langue ici, jamais dans un témoin. */
export function FournisseurLangue({ langue, langues, navigationComplete, children }: PropsWithChildren<ValeurLangue>) {
  const valeur = useMemo(() => ({ langue, langues, navigationComplete }), [langue, langues, navigationComplete]);
  return <ContexteLangue value={valeur}>{children}</ContexteLangue>;
}

export function useLangue(): Locale {
  return useContext(ContexteLangue).langue;
}

export function useT() {
  const langue = useLangue();
  return useMemo(() => getT(langue), [langue]);
}

/**
 * Page affichée : son chemin français (`page`) et son adresse publique dans la langue affichée (`adresse`). Le même
 * résultat que usePathname() rende l'adresse du navigateur (« /en/outils ») ou celle de la réécriture (« /outils ») :
 * le rendu du serveur et celui du navigateur concordent.
 */
export function usePagePublique(): { page: string; adresse: string } {
  const langue = useLangue();
  const { page } = langueDuChemin(usePathname());
  return { page, adresse: localePath(langue, page) };
}

type ProprietesLien = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  /** Chemin français de la page : le lien suit la langue de la page affichée. */
  href: string;
  prefetch?: boolean;
};

/** Trait en haut de l'écran tant que la page demandée se prépare. Rien les premiers instants (app/styles/layout.css). */
function Attente() {
  const { pending } = useLinkStatus();
  return pending ? createPortal(<span className="attente" aria-hidden="true" />, document.body) : null;
}

/**
 * Lien interne qui suit la langue de la page : « /outils » devient « /en/outils » sur une page anglaise, si la page
 * est traduite. Sinon le lien mène à la page française, signalée comme telle, et la charge en entier : la mise en page
 * (en-tête, pied de page, attribut lang) doit changer de langue avec elle.
 */
export function Lien({ href, prefetch, children, ...autres }: ProprietesLien) {
  const langue = useLangue();
  const t = useT();
  const cible = cibleDuLien(langue, href);
  const { navigationComplete } = useContext(ContexteLangue);
  if (cible.langue !== null && cible.langue !== langue) {
    return (
      <a href={cible.href} hrefLang={intlLocale[cible.langue]} {...autres}>
        {children}
        <span className="lien-langue" aria-hidden="true">
          {cible.langue.toUpperCase()}
        </span>
        <span className="visually-hidden"> {t('a11y.inFrench')}</span>
      </a>
    );
  }
  if (navigationComplete)
    return (
      <a href={cible.href} {...autres}>
        {children}
      </a>
    );
  return (
    <Link href={cible.href} prefetch={prefetch} {...autres}>
      {children}
      <Attente />
    </Link>
  );
}

/**
 * Sélecteur de langue. Tant que l'anglais n'est pas publié, l'affichage d'attente reste celui d'avant, sans lien.
 * Une fois publié : lien vers la même page dans l'autre langue si elle y est traduite, sinon vers son accueil. Le lien
 * recharge la page entière (balise a), pour que toute la mise en page change de langue.
 */
export function SelecteurLangue() {
  const { langue, langues } = useContext(ContexteLangue);
  const t = useT();
  const { page } = usePagePublique();
  if (langues.length < 2) {
    return (
      <span className="lang-sw" aria-label={t('nav.languageLabel')}>
        <strong lang="fr-CA">FR</strong>
      </span>
    );
  }
  return (
    <nav className="lang-sw" aria-label={t('nav.languageLabel')}>
      {langues.map((l, i) => (
        <Fragment key={l}>
          {i > 0 ? <span aria-hidden="true">·</span> : null}
          {l === langue ? (
            <strong aria-current="true" lang={intlLocale[l]}>
              <span aria-hidden="true">{l.toUpperCase()}</span>
              <span className="visually-hidden">{nomsDesLangues[l]}</span>
            </strong>
          ) : (
            <a href={localePath(l, pageTraduite(l, page) ? page : '/')} hrefLang={intlLocale[l]} lang={intlLocale[l]}>
              <span aria-hidden="true">{l.toUpperCase()}</span>
              <span className="visually-hidden">{nomsDesLangues[l]}</span>
            </a>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

const CLE_RECHARGEMENT = 'runax:langue-rechargee';

/**
 * Filet de sécurité. Une navigation côté client vers une page d'une autre langue (un next/link ou un router.push écrit
 * sans Lien, un history.pushState) ne rend pas de nouveau la mise en page racine : l'en-tête, le pied de page et
 * l'attribut lang resteraient dans l'ancienne langue. Dans ce cas, la page est rechargée en entier, une fois au plus par
 * adresse ; sans stockage de session, pas de rechargement (pas de boucle possible). L'adresse lue est celle du
 * navigateur, jamais celle d'une réécriture. Une redirection après une action serveur, elle, rend de nouveau tout
 * l'arbre, mise en page comprise (docs/decisions.md, « Interface en anglais »).
 */
export function GardienLangue() {
  const { langue, langues } = useContext(ContexteLangue);
  const chemin = usePathname();
  useEffect(() => {
    const adresse = window.location.pathname;
    try {
      if (langueServiePour(adresse, langues) === langue) {
        window.sessionStorage.removeItem(CLE_RECHARGEMENT);
        return;
      }
      if (window.sessionStorage.getItem(CLE_RECHARGEMENT) === adresse) return;
      window.sessionStorage.setItem(CLE_RECHARGEMENT, adresse);
    } catch {
      return;
    }
    window.location.reload();
  }, [chemin, langue, langues]);
  return null;
}
