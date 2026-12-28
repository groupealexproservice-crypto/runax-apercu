import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';

test('une page lente à venir s’annonce par un trait en haut de l’écran, qui s’en va avec elle', async ({ page }) => {
  let liberer = () => {};
  const reseauLent = new Promise<void>((suite) => {
    liberer = suite;
  });
  // Les préchargements attendent aussi : sans cela, la page serait déjà là au moment du clic.
  await page.route(/[?&]_rsc=/, async (route) => {
    await reseauLent;
    await route.continue();
  });
  await page.goto('/');
  await refuserTemoins(page);
  const trait = page.locator('.attente');
  await expect(trait).toHaveCount(0);
  await page.getByRole('main').getByRole('link', { name: 'Voir le coaching' }).first().click();
  await expect(trait).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  liberer();
  await expect(page).toHaveURL(/\/abonnement$/);
  await expect(trait).toHaveCount(0);
});
