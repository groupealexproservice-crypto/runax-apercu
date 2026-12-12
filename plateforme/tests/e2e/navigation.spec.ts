import { expect, test } from '@playwright/test';

test('le lien d’évitement est le premier arrêt du clavier et mène au contenu', async ({ page }) => {
  await page.goto('/fr/legal/confidentialite');
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await page.keyboard.press('Tab');
  const evitement = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(evitement).toBeFocused();
  await expect(evitement).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('le sélecteur de langue mène à la version anglaise, non indexée', async ({ page }) => {
  await page.goto('/fr');
  await page
    .getByRole('navigation', { name: 'Langue' })
    .getByRole('link', { name: 'English' })
    .click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('l’aperçu est fermé aux robots', async ({ request }) => {
  const reponse = await request.get('/robots.txt');
  expect(await reponse.text()).toContain('Disallow: /');
});

test('le logo officiel est présent sur chaque page', async ({ page }) => {
  for (const route of ['/fr', '/fr/temoins', '/fr/legal/licences', '/design']) {
    await page.goto(route);
    await expect(page.locator('img[src="/logo/runax-logo-officiel.svg"]').first()).toBeVisible();
  }
});
