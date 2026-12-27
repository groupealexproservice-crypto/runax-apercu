import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';
import { dateDuJour } from '../../lib/domain/validation';

test('allure à la demi-seconde, journal et récap inchangés en volume', async ({ browser }, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'allure');
  try {
    const jour = dateDuJour(new Date());
    await page.goto('/mon-espace/sorties/nouvelle');
    await page.getByLabel('Date de la sortie').fill(jour);
    await page.getByLabel('Titre').fill('Allure fictive seuil');
    await page.getByLabel('Distance (km)').fill('4,4');
    await page.getByLabel('Durée', { exact: true }).fill('14:51');
    await page.getByLabel(/Effort ressenti, de 1 à 10/).fill('5');
    await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Allure fictive seuil');
    await expect(page.getByText('3:23 /km', { exact: true })).toBeVisible();
    await expect(page.locator('li').filter({ hasText: 'Charge (effort × minutes)' }).locator('strong')).toHaveText(
      '74',
    );
    await page.goto('/mon-espace/sorties');
    await expect(page.getByText('3:23 /km', { exact: true })).toBeVisible();
    await page.goto('/mon-espace/recap/' + jour.slice(0, 7));
    await expect(page.getByText(/^4,4\skm$/)).toBeVisible();
  } finally {
    await contexte.close();
  }
});
