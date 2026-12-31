import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

test('Aujourd’hui range les cartes, le graphique et le panneau, sans répéter le menu du haut', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'bureau');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace');
    await expect(page.locator('.aujourdhui-bureau')).toBeVisible();
    expect(await page.locator('.aujourdhui-bureau').evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'grid',
    );
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();

    for (const largeur of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await expect(page.locator('header .hdr__nav')).toBeHidden();
      await expect(page.getByRole('navigation', { name: 'Mon espace' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Séance du jour' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Volume des 7 derniers jours' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Charge' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Prochaine course' })).toBeVisible();
      await expect(page.getByRole('img', { name: 'Kilomètres courus par jour, cette semaine' })).toBeVisible();
      const volume = await page.getByRole('heading', { name: 'Volume des 7 derniers jours' }).boundingBox();
      const charge = await page.getByRole('heading', { name: 'Charge' }).boundingBox();
      expect(volume).not.toBeNull();
      expect(charge).not.toBeNull();
      expect(charge!.x).toBeGreaterThan(volume!.x + 40);
      if (largeur >= 1280) {
        const panneau = await page.locator('.aujourdhui-bureau__contexte').boundingBox();
        const seance = await page.locator('.runax-seance-principale').boundingBox();
        expect(panneau).not.toBeNull();
        expect(seance).not.toBeNull();
        expect(panneau!.x).toBeGreaterThan(seance!.x + seance!.width - 8);
      }
    }

    await page.goto('/mon-espace/profil');
    await page.setViewportSize({ width: 1440, height: 900 });
    const formulaire = await page.getByRole('button', { name: 'Enregistrer le profil' }).boundingBox();
    const bloques = await page.getByRole('heading', { name: 'Membres bloqués' }).boundingBox();
    expect(bloques!.x).toBeGreaterThan(formulaire!.x + 200);
  } finally {
    await contexte.close();
  }
});
