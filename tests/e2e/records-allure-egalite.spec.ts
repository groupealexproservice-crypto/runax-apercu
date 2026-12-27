import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

test('le record d’allure égal reste à la sortie la plus récente du journal propriétaire', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'records');
  try {
    const ajouter = async (date: string, titre: string, distance: string, duree: string) => {
      await page.goto('/mon-espace/sorties/nouvelle');
      await page.getByLabel('Date de la sortie').fill(date);
      await page.getByLabel('Titre (facultatif)').fill(titre);
      await page.getByLabel('Distance (km)').fill(distance);
      await page.getByLabel('Durée', { exact: true }).fill(duree);
      await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      return page.url();
    };
    const ancien = await ajouter('2026-12-09', 'Quatre km ancien', '4,4', '14:51');
    const recent = await ajouter('2026-12-10', 'Deux km récent', '2', '6:45');
    await expect(
      page.getByText('Record personnel, calculé sur votre journal : meilleure allure.', { exact: true }),
    ).toBeVisible();
    await page.goto(ancien);
    await expect(
      page.getByText('Record personnel, calculé sur votre journal : plus longue distance, plus longue durée.', {
        exact: true,
      }),
    ).toBeVisible();
    await page.goto('/mon-espace/performance');
    // Le français rend les espaces typographiques insécables ; l'assertion texte les normalise.
    const recordAllure = page.getByRole('listitem').filter({ hasText: 'Allure la plus rapide,' });
    await expect(recordAllure).toHaveCount(1);
    await expect(recordAllure).toHaveText('Allure la plus rapide, à partir de 1 km : 3:23 /km, Deux km récent');
    await expect(recordAllure).toBeVisible();
    await page.goto(recent);
    await expect(
      page.getByText('Record personnel, calculé sur votre journal : meilleure allure.', { exact: true }),
    ).toBeVisible();
  } finally {
    await contexte.close();
  }
});
