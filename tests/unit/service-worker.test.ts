import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

/**
 * Règles de cache du service worker (public/sw.js, A5). Le fichier est exécuté tel quel dans un contexte isolé, avec
 * un faux réseau et un faux stockage des caches : aucune page ne doit être gardée, seulement la page hors ligne et
 * les fichiers construits de Next.js.
 */

const ORIGINE = 'https://runax.example';
const CACHE = 'runax-statique-v2';
const FICHIERS_HORS_LIGNE = ['/hors-ligne.html', '/hors-ligne.css'];
const SOURCE = readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8');

type Gestionnaire = (evenement: unknown) => void;
/** Requête de navigation : le constructeur Request refuse le mode « navigate », d'où cet objet simple. */
type Navigation = { url: string; method: string; mode: 'navigate' };
type Entree = Request | Navigation | string;

function cle(entree: Entree): string {
  return typeof entree === 'string' ? new URL(entree, ORIGINE).href : entree.url;
}

/** Réponse comme en renvoie le réseau ; `type` vaut « basic » pour une réponse du site lui-même. */
function reponseSite(
  corps: string,
  options: { statut?: number; entetes?: Record<string, string>; type?: ResponseType } = {},
): Response {
  const reponse = new Response(corps, { status: options.statut ?? 200, headers: options.entetes ?? {} });
  Object.defineProperty(reponse, 'type', { value: options.type ?? 'basic' });
  return reponse;
}

/** Faux réseau : une réponse par adresse, ou une erreur quand l'appareil est hors ligne. */
class FauxReseau {
  horsLigne = false;
  readonly reponses = new Map<string, () => Response>();
  readonly appels: Entree[] = [];

  definir(chemin: string, fabrique: () => Response): void {
    this.reponses.set(new URL(chemin, ORIGINE).href, fabrique);
  }

  readonly fetch = async (entree: Entree): Promise<Response> => {
    this.appels.push(entree);
    if (this.horsLigne) throw new TypeError('Failed to fetch');
    const fabrique = this.reponses.get(cle(entree));
    return fabrique ? fabrique() : reponseSite('introuvable', { statut: 404 });
  };
}

/** Faux cache : ordre d'insertion conservé, un `put` sur une adresse existante la replace en dernier. */
class FauxCache {
  readonly entrees = new Map<string, Response>();
  private readonly reseau: FauxReseau;

  constructor(reseau: FauxReseau) {
    this.reseau = reseau;
  }

  async match(entree: Entree): Promise<Response | undefined> {
    return this.entrees.get(cle(entree))?.clone();
  }

  async put(entree: Entree, reponse: Response): Promise<void> {
    this.entrees.delete(cle(entree));
    this.entrees.set(cle(entree), reponse);
  }

  async addAll(entrees: Request[]): Promise<void> {
    const recues: [Request, Response][] = [];
    for (const entree of entrees) {
      const reponse = await this.reseau.fetch(entree);
      if (!reponse.ok) throw new TypeError(`addAll : ${entree.url} a répondu ${reponse.status}`);
      recues.push([entree, reponse]);
    }
    for (const [entree, reponse] of recues) await this.put(entree, reponse);
  }

  async keys(): Promise<Request[]> {
    return [...this.entrees.keys()].map((url) => new Request(url));
  }

  async delete(entree: Entree): Promise<boolean> {
    return this.entrees.delete(cle(entree));
  }

  chemins(): string[] {
    return [...this.entrees.keys()].map((url) => new URL(url).pathname + new URL(url).search);
  }
}

class FauxCaches {
  readonly parNom = new Map<string, FauxCache>();
  private readonly reseau: FauxReseau;

  constructor(reseau: FauxReseau) {
    this.reseau = reseau;
  }

  async open(nom: string): Promise<FauxCache> {
    let cache = this.parNom.get(nom);
    if (!cache) {
      cache = new FauxCache(this.reseau);
      this.parNom.set(nom, cache);
    }
    return cache;
  }

  async keys(): Promise<string[]> {
    return [...this.parNom.keys()];
  }

  async delete(nom: string): Promise<boolean> {
    return this.parNom.delete(nom);
  }

  async match(entree: Entree, options?: { cacheName?: string }): Promise<Response | undefined> {
    if (options?.cacheName) return this.parNom.get(options.cacheName)?.match(entree);
    for (const cache of this.parNom.values()) {
      const trouvee = await cache.match(entree);
      if (trouvee) return trouvee;
    }
    return undefined;
  }
}

/** Les adresses relatives se résolvent par rapport au site, comme dans un vrai service worker. */
class RequeteDuSite extends Request {
  constructor(entree: RequestInfo | URL, init?: RequestInit) {
    super(typeof entree === 'string' ? new URL(entree, ORIGINE) : entree, init);
  }
}

function charger() {
  const reseau = new FauxReseau();
  const caches = new FauxCaches(reseau);
  const gestionnaires = new Map<string, Gestionnaire>();
  const self = {
    location: new URL(`${ORIGINE}/sw.js`),
    addEventListener: (type: string, gestionnaire: Gestionnaire) => gestionnaires.set(type, gestionnaire),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  };
  vm.runInContext(
    SOURCE,
    vm.createContext({ self, caches, fetch: reseau.fetch, Request: RequeteDuSite, Response, URL, Headers }),
    { filename: 'public/sw.js' },
  );
  for (const chemin of FICHIERS_HORS_LIGNE) reseau.definir(chemin, () => reponseSite(`copie de ${chemin}`));

  async function cycle(type: 'install' | 'activate'): Promise<void> {
    const attentes: Promise<unknown>[] = [];
    gestionnaires.get(type)?.({ waitUntil: (promesse: Promise<unknown>) => attentes.push(promesse) });
    await Promise.all(attentes);
  }

  /** Envoie une requête au service worker ; `null` s'il la laisse passer sans intervenir. */
  function requete(entree: Request | Navigation): Promise<Response> | null {
    let reponse: Promise<Response> | null = null;
    gestionnaires.get('fetch')?.({
      request: entree,
      respondWith: (promesse: Promise<Response>) => {
        reponse = Promise.resolve(promesse);
      },
    });
    return reponse;
  }

  return { reseau, caches, self, cycle, requete, statique: () => caches.parNom.get(CACHE) };
}

function navigation(chemin: string): Navigation {
  return { url: new URL(chemin, ORIGINE).href, method: 'GET', mode: 'navigate' };
}

describe('Service worker : installation et activation', () => {
  it('garde la page hors ligne et sa feuille de style, sans témoin ni cache HTTP, puis prend la main', async () => {
    const sw = charger();
    await sw.cycle('install');

    expect(sw.statique()?.chemins()).toEqual(FICHIERS_HORS_LIGNE);
    const requetes = sw.reseau.appels.filter((appel): appel is Request => appel instanceof Request);
    expect(requetes).toHaveLength(FICHIERS_HORS_LIGNE.length);
    for (const requete of requetes) {
      expect(requete.credentials).toBe('omit');
      expect(requete.cache).toBe('reload');
    }
    expect(sw.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it('échoue si un fichier de la page hors ligne manque : rien n’est installé à moitié', async () => {
    const sw = charger();
    sw.reseau.definir('/hors-ligne.css', () => reponseSite('absent', { statut: 404 }));
    await expect(sw.cycle('install')).rejects.toThrow(/hors-ligne\.css/);
    expect(sw.statique()?.chemins() ?? []).toEqual([]);
    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
  });

  it('supprime les caches BENEX ATHLETIC des versions précédentes, garde le sien et ceux qui ne sont pas à BENEX ATHLETIC', async () => {
    const sw = charger();
    await sw.caches.open('runax-statique-v0');
    await sw.caches.open('runax-ancien');
    await sw.caches.open('autre-outil');
    await sw.cycle('install');
    await sw.cycle('activate');

    expect(await sw.caches.keys()).toEqual(['autre-outil', CACHE]);
    expect(sw.self.clients.claim).toHaveBeenCalledOnce();
  });
});

describe('Service worker : navigations', () => {
  it('passe toujours par le réseau et ne garde aucune page, même publique et autorisée en cache', async () => {
    const sw = charger();
    await sw.cycle('install');
    const pages = [
      '/',
      '/mon-espace',
      '/mon-espace/securite',
      '/mon-espace/export',
      '/communaute',
      '/compte/connexion',
    ];
    for (const chemin of pages) {
      sw.reseau.definir(chemin, () =>
        reponseSite(`<h1>${chemin}</h1>`, { entetes: { 'Content-Type': 'text/html', 'Cache-Control': 'public' } }),
      );
      const reponse = await sw.requete(navigation(chemin));
      expect(await reponse?.text()).toBe(`<h1>${chemin}</h1>`);
    }
    expect(sw.statique()?.chemins()).toEqual(FICHIERS_HORS_LIGNE);
  });

  it('hors ligne, affiche la page hors ligne gardée, quelle que soit la page demandée', async () => {
    const sw = charger();
    await sw.cycle('install');
    sw.reseau.horsLigne = true;
    for (const chemin of ['/mon-espace', '/communaute', '/plans']) {
      const reponse = await sw.requete(navigation(chemin));
      expect(await reponse?.text()).toBe('copie de /hors-ligne.html');
    }
  });

  it('hors ligne et sans page gardée, laisse l’erreur du réseau au navigateur', async () => {
    const sw = charger();
    sw.reseau.horsLigne = true;
    await expect(sw.requete(navigation('/mon-espace'))).rejects.toThrow('Failed to fetch');
  });
});

describe('Service worker : requêtes ignorées', () => {
  it('ne touche ni aux formulaires, ni aux autres sites, ni aux données des pages, ni aux images, ni à l’API', async () => {
    const sw = charger();
    await sw.cycle('install');
    const ignorees = [
      new Request(`${ORIGINE}/compte/connexion`, { method: 'POST', body: 'x' }),
      new Request(`${ORIGINE}/_next/static/chunks/app.js`, { method: 'POST', body: 'x' }),
      new Request('https://autre.example/_next/static/chunks/app.js'),
      new Request('https://autre.example/hors-ligne.html'),
      new Request(`${ORIGINE}/mon-espace?_rsc=1a2b3`),
      new Request(`${ORIGINE}/api/sante`),
      new Request(`${ORIGINE}/_next/image?url=%2Fphoto.jpg&w=640&q=75`),
      new Request(`${ORIGINE}/icones/icone-192.png`),
      new Request(`${ORIGINE}/manifest.webmanifest`),
      new Request(`${ORIGINE}/hors-ligne.css?v=2`),
    ];
    for (const requete of ignorees) expect(sw.requete(requete), requete.url).toBeNull();
    expect(sw.statique()?.chemins()).toEqual(FICHIERS_HORS_LIGNE);
  });
});

describe('Service worker : fichiers construits de Next.js', () => {
  it('sont servis depuis le cache après le premier chargement, sans nouvel appel au réseau', async () => {
    const sw = charger();
    await sw.cycle('install');
    const chemin = '/_next/static/chunks/app-1a2b3c.js';
    sw.reseau.definir(chemin, () =>
      reponseSite('code', { entetes: { 'Cache-Control': 'public, max-age=31536000, immutable' } }),
    );

    const premiere = await sw.requete(new Request(`${ORIGINE}${chemin}`));
    expect(await premiere?.text()).toBe('code');
    const appels = sw.reseau.appels.length;
    sw.reseau.horsLigne = true;
    const seconde = await sw.requete(new Request(`${ORIGINE}${chemin}`));
    expect(await seconde?.text()).toBe('code');
    expect(sw.reseau.appels).toHaveLength(appels);
    expect(sw.statique()?.chemins()).toEqual([...FICHIERS_HORS_LIGNE, chemin]);
  });

  it('ne sont pas gardés si la réponse échoue, vient d’ailleurs ou interdit la mise en cache', async () => {
    const sw = charger();
    await sw.cycle('install');
    const cas: [string, () => Response][] = [
      ['/_next/static/a.js', () => reponseSite('absent', { statut: 404 })],
      ['/_next/static/b.js', () => reponseSite('erreur', { statut: 500 })],
      ['/_next/static/c.js', () => reponseSite('code', { entetes: { 'Cache-Control': 'no-store' } })],
      ['/_next/static/d.js', () => reponseSite('code', { entetes: { 'Cache-Control': 'private, max-age=60' } })],
      ['/_next/static/e.js', () => reponseSite('code', { entetes: { 'cache-control': 'No-Store' } })],
      ['/_next/static/f.js', () => reponseSite('code', { type: 'cors' })],
      ['/_next/static/g.js', () => reponseSite('code', { type: 'opaque' })],
    ];
    for (const [chemin, fabrique] of cas) {
      sw.reseau.definir(chemin, fabrique);
      const reponse = await sw.requete(new Request(`${ORIGINE}${chemin}`));
      expect(reponse, chemin).not.toBeNull();
      await reponse;
    }
    expect(sw.statique()?.chemins()).toEqual(FICHIERS_HORS_LIGNE);
  });

  it('hors ligne et absents du cache, laissent l’erreur du réseau', async () => {
    const sw = charger();
    await sw.cycle('install');
    sw.reseau.horsLigne = true;
    await expect(sw.requete(new Request(`${ORIGINE}/_next/static/chunks/inconnu.js`))).rejects.toThrow(
      'Failed to fetch',
    );
  });

  it('sont limités à 150 : les plus anciens partent, la page hors ligne reste', async () => {
    const sw = charger();
    await sw.cycle('install');
    const chemins = Array.from({ length: 155 }, (_, i) => `/_next/static/chunks/${String(i).padStart(3, '0')}.js`);
    for (const chemin of chemins) {
      sw.reseau.definir(chemin, () => reponseSite('code'));
      await sw.requete(new Request(`${ORIGINE}${chemin}`));
    }
    const gardes = sw.statique()?.chemins() ?? [];
    expect(gardes.filter((chemin) => chemin.startsWith('/_next/static/'))).toEqual(chemins.slice(5));
    expect(gardes.slice(0, FICHIERS_HORS_LIGNE.length)).toEqual(FICHIERS_HORS_LIGNE);
  });
});

describe('Service worker : page hors ligne', () => {
  it('ses fichiers passent par le réseau d’abord et la copie gardée est mise à jour', async () => {
    const sw = charger();
    await sw.cycle('install');
    sw.reseau.definir('/hors-ligne.css', () =>
      reponseSite('nouvelle feuille', { entetes: { 'Cache-Control': 'public, max-age=0' } }),
    );
    const enLigne = await sw.requete(new Request(`${ORIGINE}/hors-ligne.css`));
    expect(await enLigne?.text()).toBe('nouvelle feuille');

    sw.reseau.horsLigne = true;
    const horsLigne = await sw.requete(new Request(`${ORIGINE}/hors-ligne.css`));
    expect(await horsLigne?.text()).toBe('nouvelle feuille');
  });

  it('une réponse en échec ou interdite en cache ne remplace pas la copie gardée', async () => {
    const sw = charger();
    await sw.cycle('install');
    sw.reseau.definir('/hors-ligne.html', () => reponseSite('panne', { statut: 503 }));
    expect((await sw.requete(new Request(`${ORIGINE}/hors-ligne.html`)))?.status).toBe(503);
    sw.reseau.definir('/hors-ligne.html', () => reponseSite('privée', { entetes: { 'Cache-Control': 'no-store' } }));
    await sw.requete(new Request(`${ORIGINE}/hors-ligne.html`));

    sw.reseau.horsLigne = true;
    const reponse = await sw.requete(navigation('/mon-espace'));
    expect(await reponse?.text()).toBe('copie de /hors-ligne.html');
  });
});
