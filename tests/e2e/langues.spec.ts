import { randomBytes, randomInt } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import pg from 'pg';
import { localePath } from '../../lib/i18n/locales';
import { pagesTraduites } from '../../lib/i18n/pages';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Interface en anglais (lib/i18n/pages.ts, proxy.ts). Le premier serveur des parcours garde la configuration livrée par
 * défaut, français seul ; le second publie l'anglais (RUNAX_LANGUES=fr,en, playwright.config.ts).
 */

const SERVEUR_ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}`;

async function verifierAccessibilite(page: Page): Promise<void> {
  await expect(page).toHaveTitle(/RUNAX/);
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(resultat.violations.map((violation) => violation.id)).toEqual([]);
}

/** Contexte avec une adresse distincte : les limites de tentatives ne se mélangent pas entre parcours. */
async function ouvrir(browser: Browser, testInfo: TestInfo, baseURL: string): Promise<Page> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  return contexte.newPage();
}

async function inscrire(page: Page, pseudo: string): Promise<void> {
  await page.goto('/compte/inscription');
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await page.getByLabel('Pseudo public').fill(pseudo);
  await page.getByLabel('Courriel').fill(`${pseudo}@example.test`);
  await page.getByLabel('Mot de passe').fill(randomBytes(12).toString('base64url'));
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}

test.describe('Anglais non publié (configuration par défaut)', () => {
  test('/en répond 404, en français, et le sélecteur n’offre aucun lien vers l’anglais', async ({ page }) => {
    const reponse = await page.goto('/en');
    expect(reponse?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
    await page.goto('/');
    await expect(page.locator('header .lang-sw')).toContainText('EN');
    await expect(page.locator('a[hreflang="en-CA"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  });
});

test.describe('Anglais publié (RUNAX_LANGUES=fr,en)', () => {
  test.use({ baseURL: SERVEUR_ANGLAIS });

  for (const chemin of pagesTraduites('en')) {
    const adresse = localePath('en', chemin);
    test(`${adresse} répond 200, en anglais, sans violation WCAG 2.2 AA`, async ({ page }) => {
      const reponse = await page.goto(adresse);
      expect(reponse?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await verifierAccessibilite(page);
    });
  }

  test('accueil anglais : textes, liens, adresse canonique et versions liées', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn to run better.');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
    await expect(page).toHaveTitle('RUNAX — Learn to run, train with method');
    // Les liens vers une page traduite restent en anglais ; les autres mènent à la page française, signalée.
    await expect(page.locator('header a.hdr__logo')).toHaveAttribute('href', '/en');
    const apprendre = page.locator('header .hdr__nav a[href="/apprendre"]');
    await expect(apprendre).toHaveAttribute('hreflang', 'fr-CA');
    await expect(apprendre).toContainText('Learn');
    await expect(apprendre.locator('.visually-hidden')).toHaveText('(in French)');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute('href', /:\d+\/?$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en-CA"]')).toHaveAttribute('href', /\/en$/);
    await expect(page.locator('footer')).toContainText('Privacy');
    await expect(page.locator('footer')).not.toContainText('English coming soon');
  });

  test('la langue vient de l’adresse : un en-tête de langue envoyé par le navigateur est écrasé', async ({ page }) => {
    await page.setExtraHTTPHeaders({ 'x-runax-langue': 'en' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apprendre à courir mieux.');
  });

  test('le sélecteur passe d’une langue à l’autre, page entière comprise', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Tout refuser' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apprendre à courir mieux.');
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn to run better.');
    await expect(page.locator('header .lang-sw [aria-current="true"]')).toHaveText(/English/);
    await page.getByRole('link', { name: 'Français' }).click();
    await expect(page).toHaveURL(new RegExp(`${PORT_LANGUES_E2E}/$`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('un lien vers une page non traduite mène à la page française, chargée en entier', async ({ page }) => {
    await page.goto('/en');
    await page.getByRole('button', { name: 'Reject all' }).click();
    await page
      .getByRole('main')
      .getByRole('link', { name: /Start with the lessons/ })
      .click();
    await expect(page).toHaveURL(/\/apprendre$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('filet de sécurité : une adresse changée sans chargement vers une autre langue recharge la page', async ({
    page,
  }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    // history.pushState change l'adresse et usePathname sans rien charger (Next.js les relie) : la mise en page
    // resterait anglaise autour d'une adresse française. Le gardien recharge la page, une fois.
    await page.evaluate(() => window.history.pushState(null, '', '/apprendre'));
    await expect(page).toHaveURL(/\/apprendre$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('une page non traduite répond 404 sous /en, en anglais, avec un lien vers la version française', async ({
    page,
  }) => {
    const reponse = await page.goto('/en/apprendre');
    expect(reponse?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('link', { name: 'Read the French version' })).toHaveAttribute('href', '/apprendre');
    await verifierAccessibilite(page);
    const inconnue = await page.goto('/en/cette-page-nexiste-pas');
    expect(inconnue?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('link', { name: 'Read the French version' })).toHaveCount(0);
  });

  test('le bandeau de témoins et Alex sont en anglais', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('section.cookie').getByRole('heading')).toHaveText('Cookies');
    await page.getByRole('button', { name: 'Customize' }).click();
    await expect(page.locator('section.cookie')).toContainText('Audience measurement');
    await page.getByRole('button', { name: 'Reject all' }).click();
    await expect(page.locator('section.cookie')).toHaveCount(0);
    await page.getByRole('button', { name: /^Alex/ }).click();
    await expect(page.getByText(/Alex is not enabled yet/)).toBeVisible();
    await page.getByRole('searchbox').fill('fractionné');
    const resultat = page.locator('.alex-results a').first();
    await expect(resultat).toHaveAttribute('hreflang', 'fr-CA');
  });

  test('se déconnecter depuis une page anglaise ramène à l’accueil anglais', async ({ browser }, testInfo) => {
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    try {
      await inscrire(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await page.goto('/en');
      if (testInfo.project.name === 'mobile') {
        await page.getByRole('button', { name: 'Open the menu' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click();
      } else {
        await page.locator('header .hdr__act').getByRole('button', { name: 'Sign out' }).click();
      }
      await expect(page.locator('header a[href="/compte/connexion"]').first()).toBeAttached();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn to run better.');
    } finally {
      await page.context().close();
    }
  });

  test('après un nouvel accord donné sur une page française, le retour vers la page anglaise est entièrement en anglais', async ({
    browser,
  }, testInfo) => {
    test.skip(
      process.env.RUNAX_STOCKAGE?.trim() !== 'postgres',
      'Parcours joué sur PostgreSQL seulement : il modifie la version acceptée directement dans la base.',
    );
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const client = new pg.Client({ connectionString: process.env.RUNAX_DATABASE_URL, application_name: 'runax-e2e' });
    try {
      await inscrire(page, pseudo);
      await client.connect();
      await client.query('UPDATE usagers SET politique_version = $2 WHERE pseudo_normalise = $1', [
        pseudo,
        '2026-01-01',
      ]);
      await page.goto('/en');
      await expect(page.getByText('The privacy policy has changed.')).toBeVisible();
      // L'avis mène à la page française du nouvel accord (non traduite), avec la page anglaise comme retour.
      await page.getByRole('link', { name: /read what changes and accept it/ }).click();
      await expect(page).toHaveURL(/\/compte\/politique\?suite=%2Fen$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await page.getByLabel(/J’ai lu la politique de confidentialité/).check();
      await page.getByRole('button', { name: 'Accepter et continuer' }).click();
      // Redirection après l'action vers une page anglaise : Next.js rend de nouveau tout l'arbre, mise en page racine
      // comprise (constaté sans rechargement avec Next.js 16.5) ; le gardien de langue couvre le cas contraire.
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn to run better.');
      await expect(page.getByText('The privacy policy has changed.')).toHaveCount(0);
    } finally {
      await client.end().catch(() => undefined);
      await page.context().close();
    }
  });
});
