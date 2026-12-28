import { NextRequest } from 'next/server';
import {
  getRedirectUrl,
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Proxy : sur quelles adresses il s'exécute (préchargements de next/link compris) et ce qu'il fait de la langue.
 * La configuration est simulée : RUNAX_LANGUES est lu au démarrage (lib/config.ts).
 */
const etat = vi.hoisted(() => ({
  config: { langues: ['fr'] as string[], siteUrl: 'https://runax.example.test' },
}));

vi.mock('@/lib/config', () => ({ config: etat.config }));

const { proxy, config: configProxy } = await import('@/proxy');

const SITE = etat.config.siteUrl;
const PRECHARGEMENT = { 'next-router-prefetch': '1' };

/** Valeur d'un en-tête de requête transmis à la page par le proxy (NextResponse.next/rewrite({ request })). */
function enteteTransmis(reponse: Response, nom: string) {
  return reponse.headers.get(`x-middleware-request-${nom}`);
}

beforeEach(() => {
  etat.config.langues = ['fr'];
});

describe('adresses où le proxy s’exécute', () => {
  const passe = (url: string, headers?: Record<string, string>) =>
    unstable_doesMiddlewareMatch({ config: configProxy, url, headers });

  it('les pages, mais pas les fichiers statiques ni les routes API', () => {
    expect(passe('/')).toBe(true);
    expect(passe('/outils')).toBe(true);
    expect(passe('/en')).toBe(true);
    expect(passe('/api/sante')).toBe(false);
    expect(passe('/_next/static/chunks/app.js')).toBe(false);
  });

  it('les préchargements des pages anglaises, qui doivent être réécrits comme la page elle-même', () => {
    expect(passe('/en', PRECHARGEMENT)).toBe(true);
    expect(passe('/en/apprendre', PRECHARGEMENT)).toBe(true);
    expect(passe('/en', { purpose: 'prefetch' })).toBe(true);
  });

  it('pas les préchargements des pages françaises (aucune réécriture à faire), même celles qui commencent par « en »', () => {
    expect(passe('/outils', PRECHARGEMENT)).toBe(false);
    expect(passe('/', PRECHARGEMENT)).toBe(false);
    expect(passe('/entrainement', PRECHARGEMENT)).toBe(false);
  });

  it('une page préchargée par le navigateur, qui l’affichera telle quelle : elle garde sa politique de contenu', () => {
    for (const page of ['/', '/outils', '/compte/connexion']) {
      expect(passe(page, { purpose: 'prefetch' }), page).toBe(true);
      expect(passe(page, { 'sec-purpose': 'prefetch;prerender' }), page).toBe(true);
    }
  });
});

describe('« www. » renvoie à l’adresse publique', () => {
  /** Demande faite à un hôte, telle que le serveur la reçoit : son adresse interne, et l'hôte dans les en-têtes. */
  const demander = (chemin: string, headers: Record<string, string>) =>
    proxy(new NextRequest(`http://localhost:3000${chemin}`, { headers }));
  const WWW = { host: 'www.runax.example.test' };

  it('en une seule redirection permanente, que le navigateur ne garde pas, chemin et requête compris', () => {
    for (const [chemin, arrivee] of [
      ['/', '/'],
      ['/outils?essai=1&b=%C3%A9', '/outils?essai=1&b=%C3%A9'],
      ['/fr', '/'],
      ['/fr/outils?x=1', '/outils?x=1'],
      ['/en/communaute/clubs/abc', '/en/clubs/abc'],
    ]) {
      const reponse = demander(chemin as string, WWW);
      expect(reponse.status, chemin).toBe(308);
      expect(getRedirectUrl(reponse), chemin).toBe(`${SITE}${arrivee}`);
      expect(reponse.headers.get('Cache-Control'), chemin).toBe('no-store');
    }
  });

  it('quelle que soit la forme du nom, dans l’un ou l’autre en-tête', () => {
    const formes: Record<string, string>[] = [
      { host: 'WWW.Runax.Example.Test' },
      { host: 'www.runax.example.test:443' },
      { host: 'www.runax.example.test.' },
      { host: 'interne:8080', 'x-forwarded-host': 'www.runax.example.test, interne:8080' },
    ];
    for (const entetes of formes) {
      expect(getRedirectUrl(demander('/outils', entetes)), JSON.stringify(entetes)).toBe(`${SITE}/outils`);
    }
  });

  it('jamais ailleurs que sur l’adresse publique, quoi que contienne la requête', () => {
    for (const chemin of [
      '//ailleurs.example/x',
      '/%2F/ailleurs.example',
      '/\\ailleurs.example',
      '/@ailleurs.example',
    ]) {
      const arrivee = getRedirectUrl(demander(chemin, WWW)) ?? '';
      expect(new URL(arrivee).origin, chemin).toBe(SITE);
    }
  });

  it('jamais pour l’adresse publique, ni pour un hôte inconnu : la page est servie', () => {
    const servis: Record<string, string>[] = [
      { host: 'runax.example.test' },
      { host: 'www.runax.example.test', 'x-forwarded-host': 'runax.example.test' },
      { host: 'runax.example.test', 'x-forwarded-host': 'www.runax.example.test' },
      { host: 'www.ailleurs.example' },
      { host: 'www.runax.example.test.ailleurs.example' },
      { host: 'essai.hebergeur.example' },
    ];
    for (const entetes of servis) {
      const reponse = demander('/outils', entetes);
      expect(reponse.status, JSON.stringify(entetes)).toBe(200);
      expect(getRedirectUrl(reponse), JSON.stringify(entetes)).toBeNull();
    }
  });
});

describe('langue et réécriture', () => {
  it('anglais servi : « /en » est réécrit vers l’accueil, avec la langue dans l’en-tête', () => {
    etat.config.langues = ['fr', 'en'];
    const reponse = proxy(new NextRequest(`${SITE}/en`));
    expect(isRewrite(reponse)).toBe(true);
    expect(getRewrittenUrl(reponse)).toBe(`${SITE}/`);
    expect(enteteTransmis(reponse, 'x-runax-langue')).toBe('en');
    expect(reponse.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(reponse.headers.get('Content-Security-Policy')).toContain("media-src 'self' blob:");
    expect(reponse.headers.get('Content-Security-Policy')).toContain("style-src-attr 'unsafe-inline'");
    expect(reponse.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
  });

  it('anglais servi : une page non traduite n’est pas réécrite (404 en anglais)', () => {
    etat.config.langues = ['fr', 'en'];
    const reponse = proxy(new NextRequest(`${SITE}/en/athlete-et-coach`));
    expect(isRewrite(reponse)).toBe(false);
    expect(enteteTransmis(reponse, 'x-runax-langue')).toBe('en');
  });

  it('anglais servi : une sortie de Mon espace, un plan, leur modification, le calendrier et le suivi d’un athlète sont réécrits avec leur segment variable et leur requête', () => {
    etat.config.langues = ['fr', 'en'];
    const reponse = proxy(new NextRequest(`${SITE}/en/mon-espace/sorties/abc/modifier?x=1`));
    expect(isRewrite(reponse)).toBe(true);
    expect(getRewrittenUrl(reponse)).toBe(`${SITE}/mon-espace/sorties/abc/modifier?x=1`);
    expect(enteteTransmis(reponse, 'x-runax-langue')).toBe('en');
    const sortie = proxy(new NextRequest(`${SITE}/en/mon-espace/sorties/abc`));
    expect(isRewrite(sortie)).toBe(true);
    expect(getRewrittenUrl(sortie)).toBe(`${SITE}/mon-espace/sorties/abc`);
    expect(enteteTransmis(sortie, 'x-runax-langue')).toBe('en');
    for (const page of [
      '/mon-espace/plans',
      '/mon-espace/plans/abc',
      '/mon-espace/plans/abc/modifier',
      '/mon-espace/plans/abc/calendrier?debut=2027-01-04',
      '/mon-espace/coaching?avis=suivi-termine',
      '/mon-espace/coach',
      '/mon-espace/coach/athletes/abc?avis=programme-publie',
    ]) {
      const plan = proxy(new NextRequest(`${SITE}/en${page}`));
      expect(isRewrite(plan), page).toBe(true);
      expect(getRewrittenUrl(plan), page).toBe(`${SITE}${page}`);
      expect(enteteTransmis(plan, 'x-runax-langue'), page).toBe('en');
    }
    // Ni la liste des athlètes sans identifiant, qui n'est pas une page, ni une page sous le suivi.
    for (const page of ['/mon-espace/coach/athletes', '/mon-espace/coach/athletes/abc/def']) {
      const inconnue = proxy(new NextRequest(`${SITE}/en${page}`));
      expect(isRewrite(inconnue), page).toBe(false);
      expect(enteteTransmis(inconnue, 'x-runax-langue'), page).toBe('en');
    }
  });

  it('anglais servi : le profil, les connexions, la sécurité, la confidentialité et la modération de Mon espace, une sortie partagée et le profil d’un membre sont réécrits ; l’administration ne l’est pas', () => {
    etat.config.langues = ['fr', 'en'];
    for (const page of [
      '/mon-espace/profil',
      '/mon-espace/connexions',
      '/mon-espace/securite',
      '/mon-espace/confidentialite',
      '/mon-espace/moderation',
      '/communaute/sorties/abc',
      '/communaute/membres/test-membre',
      '/communaute?avis=membre-bloque',
    ]) {
      const reponse = proxy(new NextRequest(`${SITE}/en${page}`));
      expect(isRewrite(reponse), page).toBe(true);
      expect(getRewrittenUrl(reponse), page).toBe(`${SITE}${page}`);
      expect(enteteTransmis(reponse, 'x-runax-langue'), page).toBe('en');
    }
    // Une page de l'équipe, ou une adresse sans sortie ni membre : rien à réécrire, donc une page introuvable en anglais.
    for (const page of ['/administration/signalements', '/communaute/sorties', '/communaute/membres']) {
      const inconnue = proxy(new NextRequest(`${SITE}/en${page}`));
      expect(isRewrite(inconnue), page).toBe(false);
      expect(enteteTransmis(inconnue, 'x-runax-langue'), page).toBe('en');
    }
  });

  it('anglais non servi : « /en » n’est pas réécrit et la langue reste le français (404 en français)', () => {
    const reponse = proxy(new NextRequest(`${SITE}/en`));
    expect(isRewrite(reponse)).toBe(false);
    expect(enteteTransmis(reponse, 'x-runax-langue')).toBe('fr');
  });

  it('la langue envoyée par le navigateur est toujours écrasée d’après l’adresse', () => {
    etat.config.langues = ['fr', 'en'];
    const usurpe = { headers: { 'x-runax-langue': 'en' } };
    expect(enteteTransmis(proxy(new NextRequest(`${SITE}/outils`, usurpe)), 'x-runax-langue')).toBe('fr');
    expect(enteteTransmis(proxy(new NextRequest(`${SITE}/`, usurpe)), 'x-runax-langue')).toBe('fr');
  });

  it('un espace privé ne se met pas en cache et ne s’indexe pas', () => {
    const reponse = proxy(new NextRequest(`${SITE}/mon-espace/sorties`));
    expect(reponse.headers.get('Cache-Control')).toBe('private, no-store');
    expect(reponse.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('une adresse sans page reçoit le statut 404 avant le rendu, avec sa langue et sa politique de sécurité', () => {
    etat.config.langues = ['fr', 'en'];
    for (const [page, langue] of [
      ['/inconnue', 'fr'],
      ['/en/inconnue', 'en'],
      ['/en/athlete-et-coach', 'en'],
    ] as const) {
      const reponse = proxy(new NextRequest(`${SITE}${page}`));
      expect(reponse.status, page).toBe(404);
      expect(isRewrite(reponse), page).toBe(false);
      expect(enteteTransmis(reponse, 'x-runax-langue'), page).toBe(langue);
      expect(reponse.headers.get('Content-Security-Policy'), page).toContain("script-src 'self' 'nonce-");
    }
    for (const page of ['/outils', '/en/outils', '/athlete-et-coach', '/clubs/exemple', '/administration/comptes']) {
      expect(proxy(new NextRequest(`${SITE}${page}`)).status, page).toBe(200);
    }
  });

  it('refuse le corps d’une action au-delà de 1 Mio, avec ou sans session, sur toutes les pages', () => {
    etat.config.langues = ['fr', 'en'];
    const envoi = (page: string, longueur: string, entetes: Record<string, string> = {}) =>
      proxy(
        new NextRequest(`${SITE}${page}`, {
          method: 'POST',
          headers: { 'next-action': 'abc', 'content-length': longueur, ...entetes },
        }),
      ).status;
    const session = { cookie: 'runax-session=jeton-de-test' };
    for (const page of ['/compte/inscription', '/outils/import', '/en/outils/import', '/mon-espace/sorties/direct']) {
      expect(envoi(page, String(1024 * 1024)), page).toBe(200);
      expect(envoi(page, String(1024 * 1024 + 1)), page).toBe(413);
      expect(envoi(page, String(1024 * 1024 + 1), session), page).toBe(413);
      expect(envoi(page, 'illisible'), page).toBe(413);
    }
    // Une page demandée sans action n'est pas concernée.
    const page = new NextRequest(`${SITE}/outils`, { headers: { 'content-length': String(5 * 1024 * 1024) } });
    expect(proxy(page).status).toBe(200);
  });

  it('« /fr/... » redirige toujours vers l’adresse sans préfixe', () => {
    expect(getRedirectUrl(proxy(new NextRequest(`${SITE}/fr/outils?x=1`)))).toBe(`${SITE}/outils?x=1`);
    expect(getRedirectUrl(proxy(new NextRequest(`${SITE}/fr`)))).toBe(`${SITE}/`);
  });
});
