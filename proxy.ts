import { NextResponse, type NextRequest } from 'next/server';
import { config as configuration } from '@/lib/config';
import { ENTETE_LANGUE } from '@/lib/i18n/locales';
import { aiguiller } from '@/lib/i18n/pages';

/**
 * Proxy (anciennement « middleware ») :
 * 1. adresses : le français n'a pas de préfixe ; « /fr/... » redirige vers l'adresse sans préfixe ;
 * 2. langue : « /en/... » d'une page traduite est réécrit vers la même route, avec la langue dans l'en-tête
 *    x-runax-langue (lib/i18n/pages.ts) ; une langue non servie ou une page non traduite n'est pas réécrite et répond
 *    404. L'en-tête est toujours posé ici, d'après l'adresse : une valeur envoyée par le navigateur est écrasée ;
 * 3. sécurité : politique CSP stricte avec un nonce unique par requête (aucun script ni style inline sans nonce).
 */
/** 1 Mio pour une action publique. 10 Mio seulement pour un import déjà muni du cookie de session. */
const LIMITE_ACTION_PUBLIQUE = 1024 * 1024;
const LIMITE_ACTION_IMPORT = 10 * 1024 * 1024;

function corpsActionTropGrand(request: NextRequest, pathname: string): boolean {
  if (!request.headers.get('next-action')) return false;
  const brut = request.headers.get('content-length');
  // Sans longueur annoncée, la limite globale de Next reste le plafond. Une longueur trop grande est refusée ici,
  // avant que l’action ne lise le corps.
  if (brut === null) return false;
  if (!/^\d{1,9}$/.test(brut)) return true;
  const taille = Number(brut);
  const session = request.cookies.get('runax-session')?.value;
  const pageImport =
    pathname === '/outils/import' || pathname === '/en/outils/import' || pathname === '/mon-espace/sorties/direct';
  const plafond = session && pageImport ? LIMITE_ACTION_IMPORT : LIMITE_ACTION_PUBLIQUE;
  return taille > plafond;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (corpsActionTropGrand(request, pathname)) {
    return new NextResponse('Corps trop volumineux.', {
      status: 413,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }

  if (pathname === '/fr' || pathname.startsWith('/fr/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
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
    response = NextResponse.next({ request: { headers: requestHeaders } });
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
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
    // Pages anglaises, y compris les préchargements de next/link : ils doivent être réécrits comme la page elle-même.
    '/en',
    '/en/:path*',
  ],
};
