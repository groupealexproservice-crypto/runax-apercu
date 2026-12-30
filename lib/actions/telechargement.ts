import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPannes } from '@/lib/i18n/textes/pannes';
import { panneRattrapee } from './panne-stockage';

/** Une page qui ne charge ni n'exécute rien. Ses textes viennent du site : aucune donnée de la personne n'y entre. */
function page(langues: readonly Locale[]): string {
  const passages = langues.map((langue, i) => {
    const { titre, texte } = textesPannes[langue].telechargement;
    const niveau = i === 0 ? 'h1' : 'h2';
    return `<section lang="${langue === 'fr' ? 'fr-CA' : 'en-CA'}"><${niveau}>${titre}</${niveau}><p>${texte}</p></section>`;
  });
  return `<!doctype html>
<html lang="${langues[0] === 'en' ? 'en-CA' : 'fr-CA'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${[...langues.map((langue) => textesPannes[langue].telechargement.titre), MARQUE].join(' · ')}</title>
<style>:root{color-scheme:light dark}body{max-width:36rem;margin:0 auto;padding:2rem 1rem;font:1rem/1.6 system-ui,sans-serif}</style>
</head>
<body><main>
${passages.join('\n')}
</main></body></html>`;
}

/**
 * Prépare un téléchargement. Si le stockage tombe, une page courte le dit et invite à réessayer, au lieu d'une erreur brute.
 * Un refus, une redirection ou un défaut du code gardent leur chemin. `langues` : pour une adresse qui n'en porte pas.
 */
export async function telechargementSousPanne(
  preparer: () => Promise<Response>,
  langues?: readonly Locale[],
): Promise<Response> {
  try {
    return await preparer();
  } catch (erreur) {
    if (!panneRattrapee(erreur)) throw erreur;
    return new Response(page(langues ?? [await langueDeLaRequete()]), {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        'Cache-Control': 'no-store',
        'Retry-After': '120',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }
}
