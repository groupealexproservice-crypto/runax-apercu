import type { IncomingMessage, ServerResponse } from 'node:http';
import configuration from '@/next.config';
import { ADRESSES_BOUTIQUE } from '@/lib/domain/adresses-boutique';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { pagesTraduites } from '@/lib/i18n/pages';
import { sitePages } from '@/lib/navigation';
import { estHorsIndex } from '@/lib/seo';
import type { Repondre } from '../../scripts/facade-tls.mjs';

/**
 * Petits sites servis en mémoire pour éprouver scripts/verifier-mise-en-ligne.mjs : la plateforme telle qu'elle doit
 * répondre, dont chaque défaut se pose un par un, et trois sites qui n'en sont pas. La vraie plateforme, elle, est
 * contrôlée par la répétition de mise en ligne (scripts/repeter-mise-en-ligne.mjs).
 */
export const DOMAINE = 'runax.ca';
const ORIGINE = `https://${DOMAINE}`;
export const COMMIT = '0123456789abcdef0123456789abcdef01234567';

export interface Reponse {
  statut: number;
  entetes: Record<string, string>;
  corps: string | Buffer;
}
/** Un défaut : change la réponse à une adresse (« chemin » sans la requête, hôte et protocole compris). */
export type Defaut = (demande: { hote: string; chemin: string; securise: boolean }, reponse: Reponse) => void;

const png = (cote: number) => {
  const entete = Buffer.alloc(24);
  entete.writeUInt32BE(cote, 16);
  entete.writeUInt32BE(cote, 20);
  return entete;
};
const ICONES: Record<string, number> = {
  '/icones/192.png': 192,
  '/icones/512.png': 512,
  '/icones/pleine.png': 512,
  '/apple.png': 180,
};
const reservee = (page: string) => estHorsIndex(page) && page !== '/contact' && page !== '/outils/import';
const OUVERTES = {
  fr: sitePages.map(({ href }) => href).filter((page) => !reservee(page)),
  en: pagesTraduites('en').filter((page) => !page.includes('[') && !reservee(page)),
};

function page(langue: 'fr' | 'en', chemin: string, nonce: string): string {
  const adresse = chemin === '/' ? ORIGINE : ORIGINE + chemin;
  return `<!DOCTYPE html><html lang="${langue}-CA" data-theme="sombre"><head><title>Page · ${MARQUE}</title>
<meta name="application-name" content="${MARQUE}"/><meta name="robots" content="noindex, nofollow"/>
<link rel="canonical" href="${adresse}"/><link rel="alternate" hrefLang="fr-CA" href="${ORIGINE}"/>
<link rel="stylesheet" href="/_next/static/a.css" nonce="${nonce}"/><link rel="preload" as="font" href="/_next/static/a.woff2"/>
<link rel="icon" href="/icon.svg" sizes="any"/><link rel="apple-touch-icon" href="/apple.png" sizes="180x180"/>
<script src="/_next/static/a.js" nonce="${nonce}" async=""></script></head>
<body><main id="contenu"><h1>Titre</h1><a href="http://exemple.test/ailleurs">Un autre site</a></main>
<script nonce="${nonce}">self.__next_f.push([1,"0:{\\"P\\":null,\\"b\\":\\"${COMMIT}\\",\\"p\\":\\"\\"}"])</script></body></html>`;
}

/** La plateforme, conforme en tout point, au défaut près. */
export async function plateforme(defaut?: Defaut): Promise<Repondre> {
  const communs = Object.fromEntries(
    (await configuration.headers!())
      .find(({ source }) => source === '/:path*')!
      .headers.map(({ key, value }) => [key, value]),
  );
  let compteur = 0;
  const reponseDe = (hote: string, chemin: string, requete: string, securise: boolean): Reponse => {
    const vers = (location: string): Reponse => ({ statut: 308, entetes: { location }, corps: '' });
    if (!securise) return vers(`https://${hote}${chemin}${requete}`);
    if (hote !== DOMAINE) return vers(`${ORIGINE}${chemin}${requete}`);
    const nonce = `jeton${(compteur += 1)}`;
    const texte = (type: string, corps: string | Buffer, statut = 200): Reponse => ({
      statut,
      entetes: { ...communs, 'content-type': type },
      corps,
    });
    const html = (corps: string, statut = 200): Reponse => {
      const reponse = texte('text/html; charset=utf-8', corps, statut);
      reponse.entetes['content-security-policy'] =
        `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`;
      return reponse;
    };
    const [langue, nue] = /^\/en(?=\/|$)/.test(chemin)
      ? (['en', chemin.slice(3) || '/'] as const)
      : (['fr', chemin] as const);
    if (ADRESSES_BOUTIQUE[chemin]) return vers(ADRESSES_BOUTIQUE[chemin]);
    if (OUVERTES[langue].includes(nue) || /^\/compte\/(?:connexion|inscription)$/.test(nue))
      return html(page(langue, chemin, nonce));
    if (/^\/(?:mon-espace|administration|communaute\/challenges)/.test(nue)) {
      const prive = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' };
      if (nue.startsWith('/administration'))
        return { ...html(page(langue, chemin, nonce), 404), entetes: { ...communs, ...prive } };
      return {
        statut: 307,
        entetes: { ...communs, ...prive, location: `${langue === 'en' ? '/en' : ''}/compte/connexion?suite=x` },
        corps: '',
      };
    }
    if (chemin.startsWith('/api/recaps/')) return texte('application/json', '{}', 401);
    if (chemin === '/api/sante') return texte('application/json', JSON.stringify({ etat: 'ok', commit: COMMIT }));
    if (chemin === '/robots.txt') return texte('text/plain', 'User-Agent: *\nDisallow: /\n');
    if (chemin === '/sitemap.xml') return texte('application/xml', '<?xml version="1.0"?><urlset></urlset>');
    if (chemin === '/manifest.webmanifest') {
      const icons = Object.entries(ICONES)
        .slice(0, 3)
        .map(([src, cote]) => ({ src, sizes: `${cote}x${cote}`, type: 'image/png' }));
      return texte('application/manifest+json', JSON.stringify({ name: MARQUE, start_url: '/', icons }));
    }
    if (ICONES[chemin]) return texte('image/png', png(ICONES[chemin]));
    if (chemin === '/icon.svg') return texte('image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>');
    if (chemin === '/_next/static/a.js') return texte('application/javascript', '');
    if (chemin === '/_next/static/a.css') return texte('text/css', '');
    if (chemin === '/_next/static/a.woff2') return texte('font/woff2', '');
    return html(page(langue, chemin, nonce), 404);
  };
  return (requete: IncomingMessage, reponse: ServerResponse, securise: boolean) => {
    const { pathname, search } = new URL(requete.url!, 'http://local');
    const hote = requete.headers.host!;
    const prete = reponseDe(hote, pathname, search, securise);
    defaut?.({ hote, chemin: pathname, securise }, prete);
    reponse.writeHead(prete.statut, prete.entetes).end(requete.method === 'HEAD' ? undefined : prete.corps);
  };
}

const servir =
  (statut: number, entetes: Record<string, string>, corps: string): Repondre =>
  (_requete, reponse) =>
    void reponse.writeHead(statut, { 'content-type': 'text/html; charset=utf-8', ...entetes }).end(corps);

/** Une vitrine de boutique : même marque dans le titre, thème de boutique, panier, bouton vers un ancien aperçu. */
export const boutique = servir(
  200,
  { 'powered-by': 'Shopify', 'x-shopid': '1', 'set-cookie': '_shopify_y=x; path=/' },
  `<!doctype html><html lang="fr"><head><title>${MARQUE} · Boutique</title><link rel="canonical" href="${ORIGINE}/">
<link rel="stylesheet" href="//cdn.shopify.com/s/files/1/theme.css"><script>var Shopify = Shopify || {}; Shopify.theme = {"id":1};</script></head>
<body><main id="MainContent"><h1>${MARQUE}</h1><a href="/cart">Panier</a><a href="https://apercu-essai.up.railway.app/fr">Ouvrir la plateforme</a></main></body></html>`,
);

/** Un ancien aperçu : bonne marque, bon domaine, mais un autre site, dont les adresses mènent encore à son hébergeur. */
export const ancienApercu = servir(
  200,
  { server: 'railway-edge' },
  `<!DOCTYPE html><html lang="fr-CA"><head><title>${MARQUE} | Train smarter</title><meta name="generator" content="Astro v5.0">
<link rel="canonical" href="https://apercu-essai.up.railway.app/fr"></head><body><main id="contenu"><h1>${MARQUE}</h1></main></body></html>`,
);

/** La page de protection qui répond aux clients automatiques à la place d'une boutique. */
export const protection = servir(
  403,
  { 'powered-by': 'Shopify' },
  '<!DOCTYPE html><html lang="en-US"><head><title>Verifying your connection...</title></head><body><h1>Verifying your connection...</h1></body></html>',
);

/** Une page d'attente d'hébergeur. */
export const inconnu = servir(
  200,
  {},
  '<html><head><title>Parked Domain</title></head><body>Bientôt en ligne</body></html>',
);
