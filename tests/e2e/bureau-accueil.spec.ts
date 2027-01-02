import { expect, test } from '@playwright/test';
import { refuserTemoins, verifierAccessibilite } from './controles';

const LARGEURS = [1024, 1280, 1440, 1920] as const;

test('l’accueil ordinateur garde un menu latéral et une zone centrale, sans changer le téléphone', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await refuserTemoins(page);

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('navigation', { name: 'Navigation de l’ordinateur' })).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ouvrir le menu' })).toBeVisible();

  for (const largeur of LARGEURS) {
    await page.setViewportSize({ width: largeur, height: 900 });
    const rail = page.getByRole('navigation', { name: 'Navigation de l’ordinateur' });
    await expect(rail).toBeVisible();
    await expect(rail.getByRole('link', { name: 'Accueil' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cadre = await page.locator('.cadre-bureau').boundingBox();
    const centre = await page.locator('main#contenu').boundingBox();
    expect(cadre).not.toBeNull();
    expect(centre).not.toBeNull();
    expect(centre!.x).toBeGreaterThan(180);
    expect(centre!.width).toBeGreaterThan(largeur - 280);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const aller = page.getByRole('link', { name: 'Aller au contenu' });
  await aller.focus();
  await expect(aller).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#contenu')).toBeFocused();
  const rail = page.getByRole('navigation', { name: 'Navigation de l’ordinateur' });
  await rail.getByRole('link', { name: 'Accueil' }).focus();
  await page.keyboard.press('Tab');
  await expect(rail.getByRole('link', { name: 'Espaces' })).toBeFocused();
  await verifierAccessibilite(page);
});
