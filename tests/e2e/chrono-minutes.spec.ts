import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

test('durées cumulées à quatre chiffres : saisie et relecture du journal, plafond conservé', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'chrono-minutes');
  try {
    for (const [date, titre, duree, affiche] of [
      ['2026-12-10', 'Chrono fictif seuil', '1000:00', '16:40:00'],
      ['2026-12-11', 'Chrono fictif plafond', '4320:00', '72:00:00'],
    ]) {
      await page.goto('/mon-espace/sorties/nouvelle');
      await page.getByLabel('Date').fill(date!);
      await page.getByLabel('Titre').fill(titre!);
      await page.getByLabel('Distance (km)').fill('100');
      await page.getByLabel('Durée', { exact: true }).fill(duree!);
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre!);
      await expect(page.getByText(affiche!, { exact: true })).toBeVisible();
    }
    await page.goto('/mon-espace/sorties/nouvelle');
    await page.getByLabel('Date').fill('2026-12-12');
    await page.getByLabel('Titre').fill('Chrono fictif refus');
    await page.getByLabel('Distance (km)').fill('100');
    await page.getByLabel('Durée', { exact: true }).fill('4320:01');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(
      page.getByText('Indiquez la durée sous la forme h:mm:ss ou mm:ss, par exemple 52:30.', { exact: true }),
    ).toBeVisible();
    await page.goto('/mon-espace/sorties');
    await expect(page.getByRole('link', { name: 'Chrono fictif seuil' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chrono fictif plafond' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chrono fictif refus' })).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
