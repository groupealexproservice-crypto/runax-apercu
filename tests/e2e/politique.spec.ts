import { randomBytes, randomInt } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';

/**
 * Nouvel accord à la politique de confidentialité (lib/domain/comptes.ts, POLITIQUE_VERSION) : un compte qui avait
 * accepté une version antérieure est renvoyé vers la page du nouvel accord ; l'export, la page Confidentialité et
 * données (retrait d'un accord, suppression du compte) restent ouverts ; après l'accord, tout redevient normal.
 *
 * Le parcours remet le compte sur une version antérieure directement dans la base : il ne tourne donc que sur
 * PostgreSQL. Sur le fichier JSON, partagé par les parcours qui tournent en parallèle, une écriture extérieure au
 * serveur pourrait effacer celle d'un autre parcours.
 */

const VERSION_ANTERIEURE = '2026-01-01';
const AVIS = 'La politique de confidentialité a changé. Pour continuer à utiliser votre compte';

async function verifierAccessibilite(page: Page): Promise<void> {
  await expect(page).toHaveTitle(/BENEX ATHLETIC/);
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(resultat.violations.map((violation) => violation.id)).toEqual([]);
}

/** Version acceptée par ce compte, lue ou remplacée directement dans la base des parcours (tests/e2e/global-setup.ts). */
async function versionDansLaBase(pseudo: string, nouvelle?: string): Promise<string | null> {
  const client = new pg.Client({ connectionString: process.env.RUNAX_DATABASE_URL, application_name: 'runax-e2e' });
  await client.connect();
  try {
    if (nouvelle !== undefined) {
      await client.query('UPDATE usagers SET politique_version = $2 WHERE pseudo_normalise = $1', [pseudo, nouvelle]);
    }
    const { rows } = await client.query<{ politique_version: string }>(
      'SELECT politique_version FROM usagers WHERE pseudo_normalise = $1',
      [pseudo],
    );
    return rows[0]?.politique_version ?? null;
  } finally {
    await client.end();
  }
}

test('un compte qui avait accepté une version antérieure de la politique doit accepter la nouvelle, et garde ses droits entre-temps', async ({
  browser,
}, testInfo) => {
  test.skip(
    process.env.RUNAX_STOCKAGE?.trim() !== 'postgres',
    'Parcours joué sur PostgreSQL seulement : il modifie la version acceptée directement dans la base.',
  );
  testInfo.setTimeout(120_000);
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  const page = await contexte.newPage();
  try {
    const pseudo = `test-politique-${randomBytes(3).toString('hex')}`;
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
    expect(await versionDansLaBase(pseudo)).toBe(POLITIQUE_VERSION);

    // 1. Le compte a accepté une version antérieure : les pages de Mon espace renvoient vers le nouvel accord.
    expect(await versionDansLaBase(pseudo, VERSION_ANTERIEURE)).toBe(VERSION_ANTERIEURE);
    await page.goto('/mon-espace/sorties');
    await expect(page).toHaveURL(/\/compte\/politique\?suite=%2Fmon-espace%2Fsorties$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La politique de confidentialité a changé');
    await expect(page.getByRole('heading', { name: 'Ce qui change' })).toBeVisible();
    await expect(page.getByText(AVIS)).toHaveCount(0);
    await verifierAccessibilite(page);

    // 2. Les droits restent ouverts : Confidentialité et données, avec l'avis, et l'export.
    await page.goto('/mon-espace/confidentialite');
    await expect(page).toHaveURL(/\/mon-espace\/confidentialite$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Confidentialité et données');
    await expect(page.getByText(AVIS)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Supprimer mon compte' })).toBeVisible();
    const exporte = await page.request.get('/mon-espace/export');
    expect(exporte.status()).toBe(200);
    expect((await exporte.json()).compte).toMatchObject({ pseudo, politiqueVersion: VERSION_ANTERIEURE });
    // Un nouvel accord particulier attend l'accord à la politique ; le retrait, lui, resterait possible.
    await page.getByLabel(/J’accepte que BENEX ATHLETIC garde la fréquence cardiaque/).check();
    await page.getByRole('button', { name: 'Donner mon accord' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Acceptez d’abord la version en vigueur de la politique' }),
    ).toBeVisible();

    // 3. L'avis mène au nouvel accord, qui exige la case cochée.
    await page.getByRole('link', { name: 'lisez ce qui change et acceptez-la' }).click();
    await expect(page).toHaveURL(/\/compte\/politique\?suite=%2Fmon-espace%2Fconfidentialite$/);
    await page.getByRole('button', { name: 'Accepter et continuer' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Cochez la case pour accepter' })).toBeVisible();
    expect(await versionDansLaBase(pseudo)).toBe(VERSION_ANTERIEURE);

    // 4. Accord donné : retour à la page d'origine, sans avis, et Mon espace se rouvre.
    await page.getByLabel(/J’ai lu la politique de confidentialité/).check();
    await page.getByRole('button', { name: 'Accepter et continuer' }).click();
    await expect(page).toHaveURL(/\/mon-espace\/confidentialite$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Confidentialité et données');
    await expect(page.getByText(AVIS)).toHaveCount(0);
    expect(await versionDansLaBase(pseudo)).toBe(POLITIQUE_VERSION);
    await page.goto('/mon-espace/sorties');
    await expect(page).toHaveURL(/\/mon-espace\/sorties$/);
    await page.goto('/compte/politique');
    await expect(page).toHaveURL(/\/mon-espace$/);
  } finally {
    await contexte.close();
  }
});
