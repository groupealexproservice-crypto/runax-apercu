import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/espace.css';
import { AvisPolitique } from '@/components/compte/AvisPolitique';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { AlexPanel } from '@/components/layout/AlexPanel';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { ServiceWorker } from '@/components/layout/ServiceWorker';
import { config } from '@/lib/config';
import { DESCRIPTION_SITE } from '@/lib/seo';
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

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: {
    default: "RUNAX — Apprendre à courir, s'entraîner avec méthode",
    template: '%s · RUNAX',
  },
  description: DESCRIPTION_SITE,
  applicationName: 'RUNAX',
  robots: config.indexable ? { index: true, follow: true } : { index: false, follow: false, nocache: true },
  openGraph: {
    siteName: 'RUNAX',
    locale: 'fr_CA',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0c',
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
  return (
    <html lang="fr-CA" className={`${barlow.variable} ${inter.variable}`}>
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <SiteHeader connecte={usager !== null} />
        <main id="contenu" tabIndex={-1}>
          {usager && !usager.politiqueAJour ? <AvisPolitique /> : null}
          {children}
        </main>
        <SiteFooter />
        <AlexPanel enabled={config.alexEnabled} />
        <CookieBanner />
        {/* Application installable (A5) : en production seulement ; jamais en développement, où les fichiers changent. */}
        <ServiceWorker actif={process.env.NODE_ENV === 'production' && !config.pwaDesactivee} />
      </body>
    </html>
  );
}
