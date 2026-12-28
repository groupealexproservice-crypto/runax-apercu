'use client';

import { Marque } from '@/components/ui/Marque';
import { getT } from '@/lib/i18n/messages';
import { MARQUE } from '@/lib/ecosysteme/marque';

/**
 * La mise en page du site n'a pas pu se préparer : cette page la remplace, sans ses styles ni sa langue. Elle prend les
 * styles de la page hors ligne (public/hors-ligne.css), parle les deux langues et se passe de JavaScript.
 */
export default function SiteEnErreur() {
  const [fr, en] = [getT('fr'), getT('en')];
  return (
    <html lang="fr-CA">
      <head>
        <title>{`${fr('error.kicker')} · ${MARQUE}`}</title>
        {/* Un import mettrait ces règles, écrites pour une page seule, dans toutes les pages du site. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/hors-ligne.css" />
      </head>
      <body>
        <main className="hors-ligne">
          <div className="hors-ligne__logo" style={{ width: 168 }}>
            <Marque />
          </div>
          <h1>{fr('error.title')}</h1>
          <p>{fr('error.text')}</p>
          <p>
            <a className="hors-ligne__bouton" href="">
              {fr('error.retry')}
            </a>
          </p>
          <p className="hors-ligne__autre-langue" lang="en">
            {en('error.title')}. {en('error.text')}
          </p>
        </main>
      </body>
    </html>
  );
}
