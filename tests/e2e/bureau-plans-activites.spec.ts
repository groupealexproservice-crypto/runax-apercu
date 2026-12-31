import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('Plan et Activités utilisent la largeur de l’ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'planb');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/plans');
    await expect(page.getByRole('heading', { name: 'Mes plans enregistrés' })).toBeVisible();
    await expect(page.getByText(/Aucun plan enregistré pour l’instant/)).toBeVisible();
    expect(
      await page
        .locator('.plans-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);
    const texteTelephone = await page.locator('.plans-bureau .etat-vide p').boundingBox();
    const actionTelephone = await page.getByRole('link', { name: 'Créer un plan d’exemple' }).boundingBox();
    expect(texteTelephone).not.toBeNull();
    expect(actionTelephone).not.toBeNull();
    expect(actionTelephone!.y).toBeGreaterThan(texteTelephone!.y + 8);

    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto('/mon-espace/sorties');
    await expect(page.getByRole('heading', { name: 'Mon journal' })).toBeVisible();
    await expect(page.getByText(/Aucune sortie pour l’instant/)).toBeVisible();
    expect(
      await page
        .locator('.activites-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);

    await page.setViewportSize({ width: 390, height: 812 });
    await expect(page.getByRole('link', { name: 'Ajouter une sortie' })).toBeVisible();

    for (const largeur of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/mon-espace/plans');
      await expect(page.locator('header .hdr__nav')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Mon espace' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Mes plans enregistrés' })).toBeVisible();
      if (largeur >= 1280) {
        expect(
          await page
            .locator('.plans-bureau .etat-vide')
            .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
        ).toMatch(/ /);
        const texte = await page.locator('.plans-bureau .etat-vide p').boundingBox();
        const action = await page.getByRole('link', { name: 'Créer un plan d’exemple' }).boundingBox();
        expect(texte).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action!.x).toBeGreaterThan(texte!.x + 80);
      }

      await page.goto('/mon-espace/sorties');
      await expect(page.getByRole('heading', { name: 'Mon journal' })).toBeVisible();
      await expect(page.getByText(/Aucune sortie pour l’instant/)).toBeVisible();
      if (largeur >= 1280) {
        expect(
          await page
            .locator('.activites-bureau .etat-vide')
            .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
        ).toMatch(/ /);
        const texte = await page.locator('.activites-bureau .etat-vide p').boundingBox();
        const action = await page.getByRole('link', { name: 'Ajouter une sortie' }).boundingBox();
        expect(texte).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action!.x).toBeGreaterThan(texte!.x + 80);
      }
    }
  } finally {
    await contexte.close();
  }
});

test.describe('Plan et Activités en anglais', () => {
  test.use({ baseURL: `http://localhost:${PORT_LANGUES_E2E}` });

  test('My plans and My log keep the desktop empty layout', async ({ page }) => {
    test.setTimeout(90_000);
    const pseudo = `test-planb-${randomBytes(3).toString('hex')}`;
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
    await page.goto('/en/mon-espace/plans');
    await expect(page.getByRole('heading', { name: 'My saved plans' })).toBeVisible();
    expect(
      await page
        .locator('.plans-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).not.toMatch(/ /);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/mon-espace/plans');
    await expect(page.getByRole('navigation', { name: 'My space' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'My saved plans' })).toBeVisible();
    expect(
      await page
        .locator('.plans-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).toMatch(/ /);
    const textePlans = await page.locator('.plans-bureau .etat-vide p').boundingBox();
    const actionPlans = await page.getByRole('link', { name: 'Create a sample plan' }).boundingBox();
    expect(textePlans).not.toBeNull();
    expect(actionPlans).not.toBeNull();
    expect(actionPlans!.x).toBeGreaterThan(textePlans!.x + 80);

    await page.goto('/en/mon-espace/sorties');
    await expect(page.getByRole('heading', { name: 'My log' })).toBeVisible();
    await expect(page.getByText(/No runs yet/)).toBeVisible();
    expect(
      await page
        .locator('.activites-bureau .etat-vide')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns),
    ).toMatch(/ /);
    const texteJournal = await page.locator('.activites-bureau .etat-vide p').boundingBox();
    const actionJournal = await page.getByRole('link', { name: 'Add a run' }).boundingBox();
    expect(texteJournal).not.toBeNull();
    expect(actionJournal).not.toBeNull();
    expect(actionJournal!.x).toBeGreaterThan(texteJournal!.x + 80);
  });
});
