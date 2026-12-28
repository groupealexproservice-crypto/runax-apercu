import { NextResponse, type NextRequest } from 'next/server';
import { config as configuration } from '@/lib/config';
import { adresseDepuisBoutique } from '@/lib/domain/adresses-boutique';
import { normaliserHote } from '@/lib/domain/hotes';
import { ENTETE_LANGUE } from '@/lib/i18n/locales';
import { adresseInconnue, aiguiller } from '@/lib/i18n/pages';

/**
 * Corps d'une action serveur : 1 Mio au plus, la limite de Next.js. Aucun fichier n'est envoyé : un fichier d'activité est
 * lu dans le navigateur, qui n'envoie que son résumé et le dessin du tracé, sans coordonnées. Une longueur annoncée trop
 * grande est refusée ici, avant que l'action ne lise le corps ; sans longueur annoncée, Next.js applique sa limite.
 */
const LIMITE_ACTION = 1024 * 1024;

function corpsActionTropGrand(request: NextRequest): boolean {
  if (!request.headers.get('next-action')) return false;
  const longueur = request.headers.get('content-length');
  if (longueur === null) return false;
  return !/^\d{1,9}$/.test(longueur) || Number(longueur) > LIMITE_ACTION;
}

/** Adresse d'aujourd'hui (chemin, et requête s'il en faut une) d'une page demandée à une ancienne adresse ; sinon, la même. */
function adresseActuelle(chemin: string): string {
  const sansPrefixe = /^\/fr(?:\/|$)/.test(chemin) ? chemin.slice(3) || '/' : chemin;
  // Les clubs avaient leur page sous « Communauté », avec leur identifiant ; app/clubs/[slug] y reconnaît l'ancien lien.
  return (
    adresseDepuisBoutique(sansPrefixe) ??
    sansPrefixe.replace(/^(\/en)?\/communaute\/clubs(?=(?:\/[^/]+)?$)/, '$1/clubs')
  );
}

/**
 * Vrai si le visiteur a demandé « www. » devant l'hôte de l'adresse publique. Un hébergeur transmet l'hôte demandé dans
 * l'un ou l'autre en-tête : si l'un des deux est déjà l'adresse publique, rien n'est renvoyé, sinon la page tournerait en rond.
 */
function demandeAvecWww(request: NextRequest): boolean {
  const hote = normaliserHote(new URL(configuration.siteUrl).host);
  const demandes = ['host', 'x-forwarded-host'].map((nom) => normaliserHote(request.headers.get(nom)?.split(',')[0]));
  return demandes.includes(`www.${hote}`) && !demandes.includes(hote);
}

/**
 * Proxy (anciennement « middleware ») :
 * 1. adresses : le français n'a pas de préfixe ; « /fr/... », une ancienne adresse et « www. » mènent à l'adresse
 *    d'aujourd'hui, en une seule redirection. L'hôte d'arrivée vient de la configuration, jamais de la requête ;
 * 2. langue : « /en/... » d'une page traduite est réécrit vers la même route, avec la langue dans l'en-tête
 *    x-runax-langue (lib/i18n/pages.ts) ; une langue non servie ou une page non traduite n'est pas réécrite et répond
 *    404. L'en-tête est toujours posé ici, d'après l'adresse : une valeur envoyée par le navigateur est écrasée ;
 * 3. sécurité : politique CSP stricte avec un nonce unique par requête (aucun script ni style inline sans nonce) ;
 * 4. taille : un envoi trop grand est refusé avant d'être lu.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (corpsActionTropGrand(request)) {
    return new NextResponse('Corps trop volumineux.', {
      status: 413,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }

  const arrivee = adresseActuelle(pathname);
  const avecWww = demandeAvecWww(request);
  if (avecWww || arrivee !== pathname) {
    const url = avecWww ? new URL(configuration.siteUrl) : request.nextUrl.clone();
    const [chemin = '/', requete] = arrivee.split('?');
    url.pathname = chemin;
    url.search = [requete, request.nextUrl.search.slice(1)].filter(Boolean).join('&');
    // Pas de copie dans le navigateur : si le domaine revient à son ancien service, ces renvois ne le suivent pas.
    return NextResponse.redirect(url, { status: 308, headers: { 'Cache-Control': 'no-store' } });
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV === 'development';
  // Adresse publique lue au démarrage (lib/config.ts), pas figée au build : elle peut changer sans recompiler.
  const https = configuration.siteUrl.startsWith('https://');
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    isDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const { langue, page } = aiguiller(pathname, configuration.langues);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  requestHeaders.set(ENTETE_LANGUE, langue);

  let response: NextResponse;
  if (page === null) {
    response = NextResponse.next({
      request: { headers: requestHeaders },
      status: adresseInconnue(pathname, configuration.langues) ? 404 : 200,
    });
  } else {
    const url = request.nextUrl.clone();
    url.pathname = page;
    response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  }
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (/^\/(?:en\/)?(?:mon-espace|administration|compte)(?:\/|$)/.test(pathname)) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: [
    // Seul un préchargement de next/link, qui ne reçoit que des données, se passe du proxy. Un navigateur qui précharge une
    // page (« purpose: prefetch ») l'affiche ensuite telle quelle : elle doit avoir sa politique CSP.
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
    // Pages anglaises, y compris les préchargements de next/link : ils doivent être réécrits comme la page elle-même.
    '/en',
    '/en/:path*',
  ],
};
