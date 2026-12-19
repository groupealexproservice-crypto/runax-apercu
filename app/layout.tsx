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
import { AvisPolitique } from '@/components/compte/AvisPolitique';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeInitial } from '@/components/layout/ThemeInitial';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { AlexPanel } from '@/components/layout/AlexPanel';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { ServiceWorker } from '@/components/layout/ServiceWorker';
import { FournisseurLangue, GardienLangue } from '@/components/i18n/Langue';
import { config } from '@/lib/config';
import { intlLocale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { descriptionSite } from '@/lib/seo';
import { usagerConnecte } from '@/lib/serveur/vue';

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
    openGraph: {
      siteName: MARQUE,
      locale: intlLocale[langue].replace('-', '_'),
      type: 'website',
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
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
    <html lang={intlLocale[langue]} className={`${barlow.variable} ${inter.variable}`}>
      <body>
        <ThemeInitial />
        <FournisseurLangue langue={langue} langues={config.langues}>
          <a className="skip-link" href="#contenu">
            {getT(langue)('a11y.skip')}
          </a>
          <SiteHeader connecte={usager !== null} />
          <main id="contenu" tabIndex={-1}>
            {usager && !usager.politiqueAJour ? <AvisPolitique /> : null}
            {children}
          </main>
          <SiteFooter langue={langue} />
          <AlexPanel enabled={config.alexEnabled} />
          <CookieBanner />
          <GardienLangue />
          {/* Application installable (A5) : en production seulement ; jamais en développement, où les fichiers changent. */}
          <ServiceWorker actif={process.env.NODE_ENV === 'production' && !config.pwaDesactivee} />
        </FournisseurLangue>
      </body>
    </html>
  );
}
