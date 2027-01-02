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
import './styles/membre.css';
import './styles/membre-pages-bureau.css';
import './styles/challenges.css';
import './styles/clubs.css';
import './styles/partenaires.css';
import './styles/recap.css';
import './styles/indicateurs.css';
import './styles/objectifs.css';
import './styles/carriere.css';
import './styles/recuperation.css';
import './styles/moteurs.css';
import './styles/lab.css';
import './styles/bureau.css';
import { AvisPolitique } from '@/components/compte/AvisPolitique';
import { RailBureau } from '@/components/layout/RailBureau';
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
import { apercuPublicRecette } from '@/lib/serveur/recette-publique';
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
    metadataBase: new URL(config.siteUrlPresentation),
    title: {
      default: getT(langue)('meta.defaultTitle'),
      template: `%s · ${MARQUE}`,
    },
    description: descriptionSite(langue),
    applicationName: MARQUE,
    robots: config.indexable ? { index: true, follow: true } : { index: false, follow: false, nocache: true },
    openGraph: apercuDePartage(langue),
  };
}

export const viewport: Viewport = {
  themeColor: COULEUR_BARRE[THEME_PAR_DEFAUT],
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
  const publicApercu = await apercuPublicRecette();
  const usager = publicApercu ? null : await usagerConnecte();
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
        {publicApercu ? null : <ThemeInitial />}
        <FournisseurLangue langue={langue} langues={config.langues} navigationComplete={publicApercu}>
          <a className="skip-link" href="#contenu">
            {getT(langue)('a11y.skip')}
          </a>
          {/* Avant la page, dont il couvre le bas : au clavier et au lecteur d'écran, la question vient en premier. */}
          {publicApercu ? null : (
            <>
              <CookieBanner />
              <ScriptTemoins />
            </>
          )}
          <SiteHeader connecte={usager !== null} publicApercu={publicApercu} />
          <div className="cadre-bureau">
            <RailBureau publicApercu={publicApercu} />
            <main id="contenu" className="bureau__centre" tabIndex={-1}>
              {publicApercu ? (
                <aside className="wrap callout" role="status">
                  {langue === 'fr'
                    ? `Aperçu public ${MARQUE} — plateforme en construction. Les comptes, données personnelles et paiements restent fermés au public. Les exemples sont fictifs.`
                    : `Public ${MARQUE} preview — platform under development. Accounts, personal data and payments remain closed to the public. Examples are fictional.`}
                </aside>
              ) : null}
              {usager && !usager.politiqueAJour ? <AvisPolitique /> : null}
              {children}
            </main>
          </div>
          <SiteFooter langue={langue} publicApercu={publicApercu} />
          {publicApercu ? null : (
            <>
              <Assistant actif={config.assistantActif} />
              <GardienLangue />
            </>
          )}
          {/* Application installable (A5) : en production seulement ; jamais en développement, où les fichiers changent. */}
          {config.siteUrlPresentation === config.siteUrl ? (
            <ServiceWorker actif={process.env.NODE_ENV === 'production' && !config.pwaDesactivee} />
          ) : null}
        </FournisseurLangue>
      </body>
    </html>
  );
}
