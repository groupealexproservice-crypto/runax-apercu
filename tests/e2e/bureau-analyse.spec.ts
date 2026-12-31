import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('Analyse utilise la largeur de l’ordinateur, sans changer le téléphone', async ({ browser }, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'analb');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/performance');
    await expect(page.getByRole('heading', { name: 'Votre journal, lu par période' })).toBeVisible();
    await expect(page.getByText(/Aucune donnée pour l’instant/)).toBeVisible();
    expect(
      await page
        .locator('.analyse-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);
    const texteTelephone = await page.locator('.analyse-bureau .etat-vide p').boundingBox();
    const actionTelephone = await page.getByRole('link', { name: 'Ajouter une sortie' }).boundingBox();
    expect(texteTelephone).not.toBeNull();
    expect(actionTelephone).not.toBeNull();
    expect(actionTelephone!.y).toBeGreaterThan(texteTelephone!.y + 8);
    const chargeTelephone = await page.getByRole('heading', { name: 'Charge RPE' }).boundingBox();
    const zonesTelephone = await page.getByRole('heading', { name: 'Zones d’entraînement' }).boundingBox();
    expect(chargeTelephone).not.toBeNull();
    expect(zonesTelephone).not.toBeNull();
    expect(zonesTelephone!.y).toBeGreaterThan(chargeTelephone!.y + 8);

    await page.setViewportSize({ width: 320, height: 812 });
    await expect(page.getByRole('heading', { name: 'Votre journal, lu par période' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 812 });
    await expect(page.getByRole('link', { name: 'Ajouter une sortie' })).toBeVisible();

    for (const largeur of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/mon-espace/performance');
      await expect(page.locator('header .hdr__nav')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Mon espace' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Votre journal, lu par période' })).toBeVisible();
      await expect(page.getByText(/Aucune donnée pour l’instant/)).toBeVisible();
      const charge = await page.getByRole('heading', { name: 'Charge RPE' }).boundingBox();
      const zones = await page.getByRole('heading', { name: 'Zones d’entraînement' }).boundingBox();
      expect(charge).not.toBeNull();
      expect(zones).not.toBeNull();
      expect(zones!.x).toBeGreaterThan(charge!.x + 40);
      if (largeur >= 1280) {
        expect(
          await page
            .locator('.analyse-bureau .etat-vide')
            .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
        ).toMatch(/ /);
        const texte = await page.locator('.analyse-bureau .etat-vide p').boundingBox();
        const action = await page.getByRole('link', { name: 'Ajouter une sortie' }).boundingBox();
        expect(texte).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action!.x).toBeGreaterThan(texte!.x + 80);
        const records = await page.getByRole('heading', { name: 'Records par distance' }).boundingBox();
        expect(records).not.toBeNull();
        expect(records!.x).toBeGreaterThan(zones!.x + 40);
      }
    }
  } finally {
    await contexte.close();
  }
});

test.describe('Analyse en anglais', () => {
  test.use({ baseURL: `http://localhost:${PORT_LANGUES_E2E}` });

  test('Performance in English keeps the desktop empty layout', async ({ page }) => {
    test.setTimeout(90_000);
    const pseudo = `test-analb-${randomBytes(3).toString('hex')}`;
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
    await page.goto('/en/mon-espace/performance');
    await expect(page.getByRole('heading', { name: 'Your log, read by period' })).toBeVisible();
    expect(
      await page
        .locator('.analyse-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/mon-espace/performance');
    await expect(page.getByRole('navigation', { name: 'My space' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your log, read by period' })).toBeVisible();
    await expect(page.getByText(/No data yet/)).toBeVisible();
    expect(
      await page
        .locator('.analyse-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).toMatch(/ /);
    const texte = await page.locator('.analyse-bureau .etat-vide p').boundingBox();
    const action = await page.getByRole('link', { name: 'Add a run' }).boundingBox();
    expect(texte).not.toBeNull();
    expect(action).not.toBeNull();
    expect(action!.x).toBeGreaterThan(texte!.x + 80);
    const charge = await page.getByRole('heading', { name: 'RPE load' }).boundingBox();
    const zones = await page.getByRole('heading', { name: 'Training zones' }).boundingBox();
    expect(charge).not.toBeNull();
    expect(zones).not.toBeNull();
    expect(zones!.x).toBeGreaterThan(charge!.x + 40);
  });
});
