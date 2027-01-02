import { expect, test } from '@playwright/test';
import { ouvrirMembre } from './membres';

test('le profil et la confidentialité utilisent la largeur de l’ordinateur, sans changer le téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'profilb');
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/profil');
    expect(await page.locator('.profil-bureau').evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'grid',
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator('header .hdr__nav')).toBeHidden();
    expect(await page.locator('.profil-bureau').evaluate((element) => getComputedStyle(element).display)).toBe('grid');
    const formulaire = await page.getByRole('button', { name: 'Enregistrer le profil' }).boundingBox();
    const bloques = await page.getByRole('heading', { name: 'Membres bloqués' }).boundingBox();
    expect(formulaire).not.toBeNull();
    expect(bloques).not.toBeNull();
    expect(bloques!.x).toBeGreaterThan(formulaire!.x + 200);
    const largeur = await page.locator('.profil-bureau').evaluate((element) => element.getBoundingClientRect().width);
    expect(largeur).toBeGreaterThan(860);

    await page.goto('/mon-espace/confidentialite');
    expect(await page.locator('.reglages-bureau').evaluate((element) => getComputedStyle(element).display)).toBe(
      'grid',
    );
    const exportTitre = await page.getByRole('heading', { name: 'Exporter mes données' }).boundingBox();
    const sante = await page.getByRole('heading', { name: 'Données de santé' }).boundingBox();
    expect(exportTitre).not.toBeNull();
    expect(sante).not.toBeNull();
    expect(sante!.x).toBeGreaterThan(exportTitre!.x + 80);

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.locator('.reglages-bureau').evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'grid',
    );
  } finally {
    await contexte.close();
  }
});
