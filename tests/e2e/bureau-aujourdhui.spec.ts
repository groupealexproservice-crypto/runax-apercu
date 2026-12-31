import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

test('Aujourd’hui et le profil utilisent la largeur de l’ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'bureau');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace');
    const tableau = page.locator('.runax-dashboard');
    await expect(tableau).toBeVisible();
    expect(await tableau.evaluate((element) => getComputedStyle(element).display)).not.toBe('grid');

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole('heading', { name: 'Séance du jour' })).toBeVisible();
    expect(await tableau.evaluate((element) => getComputedStyle(element).display)).toBe('grid');
    const cartes = page.locator('.runax-dashboard > .seance-jour:not(.runax-seance-principale)');
    expect(await cartes.count()).toBeGreaterThan(1);
    const premiere = await cartes.nth(0).boundingBox();
    const seconde = await cartes.nth(1).boundingBox();
    expect(premiere).not.toBeNull();
    expect(seconde).not.toBeNull();
    expect(Math.abs(premiere!.y - seconde!.y)).toBeLessThan(8);
    expect(seconde!.x).toBeGreaterThan(premiere!.x + premiere!.width - 4);

    await page.goto('/mon-espace/profil');
    const profil = page.locator('.profil-bureau');
    expect(await profil.evaluate((element) => getComputedStyle(element).display)).toBe('grid');
    const formulaire = await page.getByRole('button', { name: 'Enregistrer le profil' }).boundingBox();
    const bloques = await page.getByRole('heading', { name: 'Membres bloqués' }).boundingBox();
    expect(formulaire).not.toBeNull();
    expect(bloques).not.toBeNull();
    expect(bloques!.x).toBeGreaterThan(formulaire!.x + 200);

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await profil.evaluate((element) => getComputedStyle(element).display)).not.toBe('grid');
  } finally {
    await contexte.close();
  }
});
