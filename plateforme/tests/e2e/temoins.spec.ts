import { expect, test } from '@playwright/test';

test.describe('bandeau de témoins', () => {
  test('apparaît à la première visite, sans rien enregistrer avant le choix', async ({ page }) => {
    await page.goto('/fr');
    const bandeau = page.getByRole('region', { name: 'Vos témoins, vos choix' });
    await expect(bandeau).toBeVisible();
    const stockage = await page.evaluate(() => Object.keys(localStorage));
    expect(stockage).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test('refuser est aussi simple et visible qu’accepter', async ({ page }) => {
    await page.goto('/fr');
    const refuser = page.getByRole('button', { name: 'Tout refuser' });
    const accepter = page.getByRole('button', { name: 'Tout accepter' });
    const [r, a] = await Promise.all([refuser.boundingBox(), accepter.boundingBox()]);
    expect(r && a).toBeTruthy();
    expect(Math.abs((r?.width ?? 0) - (a?.width ?? 0))).toBeLessThan(2);
    expect(Math.abs((r?.height ?? 0) - (a?.height ?? 0))).toBeLessThan(2);
    await refuser.click();
    await expect(page.getByRole('region', { name: 'Vos témoins, vos choix' })).toBeHidden();
    const choix = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('runax.temoins') ?? '{}'),
    );
    expect(choix).toMatchObject({ mesure: false, preferences: false });
  });

  test('les cases sont décochées par défaut et le choix se modifie depuis le pied de page', async ({
    page,
  }) => {
    await page.goto('/fr');
    await page.getByRole('button', { name: 'Choisir' }).click();
    await expect(page.getByRole('checkbox', { name: /Mesure d'audience/ })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Préférences/ })).not.toBeChecked();
    await page.getByRole('checkbox', { name: /Préférences/ }).check();
    await page.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    await page.reload();
    await expect(page.getByRole('region', { name: 'Vos témoins, vos choix' })).toBeHidden();
    await page.getByRole('button', { name: 'Gérer les témoins' }).click();
    await expect(page.getByRole('checkbox', { name: /Préférences/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Mesure d'audience/ })).not.toBeChecked();
  });
});
