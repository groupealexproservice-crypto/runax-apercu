import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';

test('le laboratoire enregistre une séance prévue et une course visée, sans inventer de chrono', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'lab');
  try {
    const jour = dateDuJour(new Date());
    await page.goto('/mon-espace/performance');
    await expect(page.getByRole('heading', { name: 'Saisir le laboratoire' })).toBeVisible();
    const prevu = page.getByRole('region', { name: 'Séance prévue' });
    await prevu.getByLabel('Durée prévue').fill('41:00');
    await prevu.getByLabel('Distance prévue (km)').fill('10');
    await page.getByRole('button', { name: 'Enregistrer la séance prévue' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Séance prévue enregistrée' })).toBeVisible();
    await expect(page.getByText(`prévu 41:00 · 10 km`)).toBeVisible();

    await page.getByLabel('Objectif de temps').fill('50:00');
    await page.getByRole('button', { name: 'Enregistrer la course visée' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Objectif de course enregistré' })).toBeVisible();
    await expect(page.getByText('Objectif : 50:00')).toBeVisible();
    await expect(page.getByText(/estimation/i).first()).toBeVisible();
    await verifierAccessibilite(page);

    await page.goto('/espaces/pro');
    await expect(page.getByRole('heading', { name: 'Entraîneurs' })).toBeVisible();
    await expect(page.getByText('Ce compte n’a pas le rôle coach.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voir l’espace partenaire' })).toBeVisible();
    await verifierAccessibilite(page);

    await page.goto('/espaces');
    await expect(
      page.getByText('Aucune application n’est publiée dans l’App Store ni dans Google Play.'),
    ).toBeVisible();
    expect(jour).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  } finally {
    await contexte.close();
  }
});
