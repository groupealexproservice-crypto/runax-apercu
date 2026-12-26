import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/espace.css';
import './styles/flagship.css';
import './styles/produit.css';
import './styles/challenges.css';
import './styles/clubs.css';
import './styles/partenaires.css';
import './styles/recap.css';
import './styles/indicateurs.css';
import { AvisPolitique } from '@/components/compte/AvisPolitique';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeInitial } from '@/components/layout/ThemeInitial';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Assistant } from '@/components/layout/Assistant';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { ScriptTemoins } from '@/components/layout/ScriptTemoins';
import { ServiceWorker } from '@/components/layout/ServiceWorker';
import { FournisseurLangue, GardienLangue } from '@/components/i18n/Langue';
import { config } from '@/lib/config';
import { intlLocale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { apercuDePartage, descriptionSite } from '@/lib/seo';
import { usagerConnecte } from '@/lib/serveur/vue';
import { COULEUR_BARRE, THEME_PAR_DEFAUT } from '@/lib/theme';

const barlow = localFont({
  src: [
    { path: './fonts/barlow-condensed-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: './fonts/barlow-condensed-latin-800-normal.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-barlow',
  display: 'swap',
});

const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  variable: '--font-inter',
  display: 'swap',
  weight: '100 900',
});

/** Titre, description et langue Open Graph suivent la langue de la page (proxy.ts, lib/i18n/serveur.ts). */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  return {
    metadataBase: new URL(config.siteUrl),
    title: {
      default: getT(langue)('meta.defaultTitle'),
      template: `%s · ${MARQUE}`,
    },
    description: descriptionSite(langue),
    applicationName: MARQUE,
    robots: config.indexable ? { index: true, follow: true } : { index: false, follow: false, nocache: true },
    openGraph: apercuDePartage(langue),
    appleWebApp: {
      capable: true,
      title: MARQUE,
      statusBarStyle: 'black-translucent',
    },
    // Next.js 16 émet mobile-web-app-capable ; iOS lit encore apple-mobile-web-app-capable.
    other: { 'apple-mobile-web-app-capable': 'yes' },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  themeColor: COULEUR_BARRE[THEME_PAR_DEFAUT],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * Le nonce du CSP (posé par proxy.ts) n'existe qu'au rendu à la requête : `connection()` force donc
 * le rendu dynamique de toutes les pages. Sans cela, les scripts inline de Next seraient bloqués.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  // Connecté, même sans accord à la version en vigueur de la politique : l'avis ci-dessous le lui demande.
  const usager = await usagerConnecte();
  const langue = await langueDeLaRequete();
  return (
    // ThemeInitial remplace data-theme avant l'affichage si ce navigateur a gardé un autre choix.
    <html
      lang={intlLocale[langue]}
      data-theme={THEME_PAR_DEFAUT}
      className={`${barlow.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeInitial />
        <FournisseurLangue langue={langue} langues={config.langues}>
          <a className="skip-link" href="#contenu">
            {getT(langue)('a11y.skip')}
          </a>
          {/* Avant la page, dont il couvre le bas : au clavier et au lecteur d'écran, la question vient en premier. */}
          <CookieBanner />
          <ScriptTemoins />
          <SiteHeader connecte={usager !== null} />
          <main id="contenu" tabIndex={-1}>
            {usager && !usager.politiqueAJour ? <AvisPolitique /> : null}
            {children}
          </main>
          <SiteFooter langue={langue} />
          <Assistant actif={config.assistantActif} />
          <GardienLangue />
          {/* Application installable (A5) : en production seulement ; jamais en développement, où les fichiers changent. */}
          <ServiceWorker actif={process.env.NODE_ENV === 'production' && !config.pwaDesactivee} />
        </FournisseurLangue>
      </body>
    </html>
  );
}
