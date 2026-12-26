import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { refuserTemoins, verifierAccessibilite } from './controles';

/**
 * Application installable (A5) : manifeste et icônes, service worker, page hors ligne en mode avion simulé, et aucune
 * page privée gardée sur l'appareil, avant comme après la déconnexion. Le compte créé est un compte de test : courriel
 * sur le domaine réservé .test, pseudo préfixé par « test- », mot de passe généré à chaque série.
 *
 * Le mode avion est simulé par le navigateur de test : cela ne remplace pas l'essai sur de vrais téléphones
 * (docs/liste-controle-manuelle.md).
 */

const PERMISSIONS_ATTENDUES =
  'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), screen-wake-lock=(self), interest-cohort=()';
const FICHIERS_HORS_LIGNE = ['/hors-ligne.html', '/hors-ligne.css'];
const CACHE = 'runax-statique-v2';

interface Session {
  contexte: BrowserContext;
  page: Page;
}

interface EntreeDeCache {
  cache: string;
  chemin: string;
  type: string;
}

async function ouvrir(browser: Browser, testInfo: TestInfo): Promise<Session> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  return { contexte, page: await contexte.newPage() };
}

/** Attend que le service worker soit actif et qu'il contrôle la page. */
async function attendreServiceWorker(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

/** Tout ce que les caches du site contiennent, lu depuis la page comme le ferait n'importe quel script du site. */
async function contenuDesCaches(page: Page): Promise<EntreeDeCache[]> {
  return page.evaluate(async () => {
    const entrees: { cache: string; chemin: string; type: string }[] = [];
    for (const nom of await caches.keys()) {
      const cache = await caches.open(nom);
      for (const requete of await cache.keys()) {
        const reponse = await cache.match(requete);
        const url = new URL(requete.url);
        entrees.push({
          cache: nom,
          chemin: url.pathname + url.search,
          type: reponse?.headers.get('content-type') ?? '',
        });
      }
    }
    return entrees;
  });
}

async function seDeconnecter(page: Page): Promise<void> {
  // Sur téléphone, le bouton est dans le menu.
  if ((await page.getByRole('button', { name: 'Se déconnecter' }).count()) === 0) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  }
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('Application installable', () => {
  test('le manifeste est servi et lié dans la page, ses icônes et l’icône Apple répondent', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'BENEX ATHLETIC');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', /.+/);

    const reponse = await request.get('/manifest.webmanifest');
    expect(reponse.status()).toBe(200);
    expect(reponse.headers()['content-type']).toContain('application/manifest+json');
    const manifeste = (await reponse.json()) as { name: string; start_url: string; icons: { src: string }[] };
    expect(manifeste.name).toBe('BENEX ATHLETIC');
    expect(manifeste.start_url).toBe('/');

    const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    expect(apple).toMatch(/^\/apple-icon\.png/);
    for (const adresse of [...manifeste.icons.map((icone) => icone.src), apple ?? '']) {
      const icone = await request.get(adresse);
      expect(icone.status(), adresse).toBe(200);
      expect(icone.headers()['content-type'], adresse).toBe('image/png');
    }
  });

  test('l’en-tête Permissions-Policy reste inchangé, y compris pour le service worker et la page hors ligne', async ({
    request,
  }) => {
    for (const chemin of ['/', '/sw.js', '/hors-ligne.html', '/manifest.webmanifest']) {
      const reponse = await request.get(chemin);
      expect(reponse.status(), chemin).toBe(200);
      expect(reponse.headers()['permissions-policy'], chemin).toBe(PERMISSIONS_ATTENDUES);
    }
    const sw = await request.get('/sw.js');
    expect(sw.headers()['content-type']).toMatch(/javascript/);
  });

  test('hors ligne, une page non visitée affiche la page hors ligne accessible, et « Réessayer » la recharge', async ({
    browser,
  }, testInfo) => {
    const { contexte, page } = await ouvrir(browser, testInfo);
    try {
      await page.goto('/');
      await attendreServiceWorker(page);

      await contexte.setOffline(true);
      const reponse = await page.goto('/plan-du-site');
      expect(reponse?.fromServiceWorker()).toBe(true);
      await expect(page.getByRole('heading', { level: 1, name: 'Vous êtes hors ligne' })).toBeVisible();
      await expect(page).toHaveURL(/\/plan-du-site$/);
      await expect(page).toHaveTitle('Hors ligne · BENEX ATHLETIC');
      await verifierAccessibilite(page);

      await contexte.setOffline(false);
      await page.getByRole('link', { name: 'Réessayer' }).click();
      await expect(page).toHaveURL(/\/plan-du-site$/);
      await expect(page.getByRole('heading', { name: 'Vous êtes hors ligne' })).toHaveCount(0);
      await expect(page).toHaveTitle(/BENEX ATHLETIC/);
    } finally {
      await contexte.close();
    }
  });

  test('aucune page privée n’est gardée : après connexion, visite de Mon espace et de la communauté, puis déconnexion', async ({
    browser,
  }, testInfo) => {
    const suffixe = randomBytes(3).toString('hex');
    const pseudo = `test-pwa-${testInfo.project.name}-${suffixe}`;
    const { contexte, page } = await ouvrir(browser, testInfo);
    try {
      await page.goto('/compte/inscription');
      await refuserTemoins(page);
      await attendreServiceWorker(page);
      await page.getByLabel('Pseudo public').fill(pseudo);
      await page.getByLabel('Courriel').fill(`${pseudo}@example.test`);
      await page.getByLabel('Mot de passe').fill(randomBytes(12).toString('base64url'));
      await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
      await page.getByLabel('Date de naissance').fill('1990-05-20');
      await page.getByLabel(/politique de confidentialité/).check();
      await page.getByRole('button', { name: 'Créer mon compte' }).click();
      await expect(page).toHaveURL(/\/mon-espace$/);
      await expect(page.getByRole('heading', { level: 1, name: 'Bonjour', exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).not.toContainText(pseudo);

      // Navigations complètes, servies par le service worker (réseau seulement).
      for (const chemin of ['/mon-espace', '/mon-espace/securite', '/mon-espace/confidentialite', '/communaute']) {
        const reponse = await page.goto(chemin);
        expect(reponse?.status(), chemin).toBe(200);
        expect(reponse?.fromServiceWorker(), chemin).toBe(true);
      }

      const entrees = await contenuDesCaches(page);
      expect([...new Set(entrees.map((entree) => entree.cache))]).toEqual([CACHE]);
      const interdites = entrees.filter(
        (entree) => !FICHIERS_HORS_LIGNE.includes(entree.chemin) && !entree.chemin.startsWith('/_next/static/'),
      );
      expect(interdites).toEqual([]);
      expect(entrees.filter((entree) => entree.type.includes('text/html')).map((entree) => entree.chemin)).toEqual([
        '/hors-ligne.html',
      ]);
      // Les fichiers construits passent bien par le service worker : il contrôlait ces pages.
      expect(entrees.some((entree) => entree.chemin.startsWith('/_next/static/'))).toBe(true);
      const contenu = await page.evaluate(async () => {
        const textes: string[] = [];
        for (const nom of await caches.keys()) {
          const cache = await caches.open(nom);
          for (const requete of await cache.keys()) textes.push((await (await cache.match(requete))?.text()) ?? '');
        }
        return textes.join('\n');
      });
      expect(contenu).not.toContain(pseudo);
      expect(contenu).not.toContain('@example.test');

      await seDeconnecter(page);
      await contexte.setOffline(true);
      await page.goto('/mon-espace');
      await expect(page.getByRole('heading', { level: 1, name: 'Vous êtes hors ligne' })).toBeVisible();
      await expect(page.getByText(pseudo)).toHaveCount(0);
    } finally {
      await contexte.close();
    }
  });
});
