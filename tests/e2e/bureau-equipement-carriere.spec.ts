import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('Équipement et Carrière utilisent la largeur de l’ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'eqcar');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/equipement');
    await expect(page.getByRole('heading', { name: 'Vos chaussures' })).toBeVisible();
    await expect(page.getByText('Aucune paire pour l’instant.')).toBeVisible();
    expect(await page.locator('.equipement-bureau').evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'grid',
    );
    const pairesTelephone = await page.getByRole('heading', { name: 'Paires en service' }).boundingBox();
    const ajouterTelephone = await page.getByRole('heading', { name: 'Ajouter une paire' }).boundingBox();
    expect(pairesTelephone).not.toBeNull();
    expect(ajouterTelephone).not.toBeNull();
    expect(ajouterTelephone!.y).toBeGreaterThan(pairesTelephone!.y + 8);

    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto('/mon-espace/carriere');
    await expect(page.getByRole('heading', { name: 'Votre passeport de carrière' })).toBeVisible();
    await expect(page.getByText(/Votre passeport est encore vide/)).toBeVisible();
    const largeurTelephone = await page
      .locator('.carriere-bureau')
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(largeurTelephone).toBeLessThan(320);

    await page.setViewportSize({ width: 390, height: 812 });
    await expect(page.getByRole('link', { name: 'Ajouter une sortie' })).toBeVisible();

    for (const largeur of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/mon-espace/equipement');
      await expect(page.locator('header .hdr__nav')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Mon espace' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Vos chaussures' })).toBeVisible();
      if (largeur >= 1280) {
        expect(await page.locator('.equipement-bureau').evaluate((element) => getComputedStyle(element).display)).toBe(
          'grid',
        );
        const paires = await page.getByRole('heading', { name: 'Paires en service' }).boundingBox();
        const ajouter = await page.getByRole('heading', { name: 'Ajouter une paire' }).boundingBox();
        expect(paires).not.toBeNull();
        expect(ajouter).not.toBeNull();
        expect(ajouter!.x).toBeGreaterThan(paires!.x + 80);
        const largeurBureau = await page
          .locator('.equipement-bureau')
          .evaluate((element) => element.getBoundingClientRect().width);
        expect(largeurBureau).toBeGreaterThan(860);
      }

      await page.goto('/mon-espace/carriere');
      await expect(page.getByRole('heading', { name: 'Votre passeport de carrière' })).toBeVisible();
      await expect(page.getByText(/Votre passeport est encore vide/)).toBeVisible();
      if (largeur >= 1280) {
        const largeurBureau = await page
          .locator('.carriere-bureau')
          .evaluate((element) => element.getBoundingClientRect().width);
        expect(largeurBureau).toBeGreaterThan(860);
      }
    }
  } finally {
    await contexte.close();
  }
});

test.describe('Équipement et Carrière en anglais', () => {
  test.use({ baseURL: `http://localhost:${PORT_LANGUES_E2E}` });

  test('Gear and Career keep the desktop width', async ({ page }) => {
    test.setTimeout(90_000);
    const pseudo = `test-eqcar-${randomBytes(3).toString('hex')}`;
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
    await page.goto('/en/mon-espace/equipement');
    await expect(page.getByRole('heading', { name: 'Your shoes' })).toBeVisible();
    expect(await page.locator('.equipement-bureau').evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'grid',
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/mon-espace/equipement');
    await expect(page.getByRole('navigation', { name: 'My space' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your shoes' })).toBeVisible();
    expect(await page.locator('.equipement-bureau').evaluate((element) => getComputedStyle(element).display)).toBe(
      'grid',
    );
    const pairs = await page.getByRole('heading', { name: 'Pairs in use' }).boundingBox();
    const add = await page.getByRole('heading', { name: 'Add a pair' }).boundingBox();
    expect(pairs).not.toBeNull();
    expect(add).not.toBeNull();
    expect(add!.x).toBeGreaterThan(pairs!.x + 80);

    await page.goto('/en/mon-espace/carriere');
    await expect(page.getByRole('heading', { name: 'Your career passport' })).toBeVisible();
    await expect(page.getByText(/Your passport is still empty/)).toBeVisible();
    const largeurBureau = await page
      .locator('.carriere-bureau')
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(largeurBureau).toBeGreaterThan(860);
  });
});
