import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('l’Académie range les modules en colonnes sur ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'acadb');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/academie');
    await expect(page.getByRole('heading', { name: 'Modules de méthode' })).toBeVisible();
    const premierTelephone = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(0).boundingBox();
    const secondTelephone = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(1).boundingBox();
    expect(premierTelephone).not.toBeNull();
    expect(secondTelephone).not.toBeNull();
    expect(secondTelephone!.y).toBeGreaterThan(premierTelephone!.y + 8);
    expect(
      await page
        .locator('.academie-bureau .liste-modules')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);

    await page.setViewportSize({ width: 320, height: 812 });
    await expect(page.getByRole('heading', { name: 'Modules de méthode' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 812 });
    await expect(page.locator('.academie-bureau .liste-modules .carte-verre').first()).toBeVisible();

    for (const largeur of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/mon-espace/academie');
      await expect(page.locator('header .hdr__nav')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Mon espace' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Modules de méthode' })).toBeVisible();
      if (largeur >= 1280) {
        expect(
          await page
            .locator('.academie-bureau .liste-modules')
            .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
        ).toMatch(/ /);
        const premier = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(0).boundingBox();
        const second = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(1).boundingBox();
        expect(premier).not.toBeNull();
        expect(second).not.toBeNull();
        expect(second!.x).toBeGreaterThan(premier!.x + 80);
      }
    }
  } finally {
    await contexte.close();
  }
});

test.describe('Académie en anglais', () => {
  test.use({ baseURL: `http://localhost:${PORT_LANGUES_E2E}` });

  test('Academy keeps the desktop module grid', async ({ page }) => {
    test.setTimeout(90_000);
    const pseudo = `test-acadb-${randomBytes(3).toString('hex')}`;
    await page.goto('/en/compte/inscription');
    await refuserTemoins(page, 'Reject all');
    await page.getByLabel('Public username').fill(pseudo);
    await page.getByLabel('Email').fill(`${pseudo}@example.test`);
    await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'));
    await page.getByLabel('Country or region of residence').selectOption('CA-QC');
    await page.getByLabel('Date of birth').fill('1990-05-20');
    await page.getByLabel(/I have read the privacy policy/).check();
    await page.getByRole('button', { name: 'Create my account' }).click();
    await expect(page).toHaveURL(/\/en\/mon-espace$/);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/en/mon-espace/academie');
    await expect(page.getByRole('heading', { name: 'Method modules' })).toBeVisible();
    expect(
      await page
        .locator('.academie-bureau .liste-modules')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/mon-espace/academie');
    await expect(page.getByRole('navigation', { name: 'My space' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Method modules' })).toBeVisible();
    expect(
      await page
        .locator('.academie-bureau .liste-modules')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).toMatch(/ /);
    const first = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(0).boundingBox();
    const second = await page.locator('.academie-bureau .liste-modules .carte-verre').nth(1).boundingBox();
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(second!.x).toBeGreaterThan(first!.x + 80);
  });
});
