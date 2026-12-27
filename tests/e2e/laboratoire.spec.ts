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
    await expect(page.getByRole('heading', { name: 'Passages estimés' })).toBeVisible();
    await expect(page.getByText('Ce sont des estimations, pas un chrono promis.')).toBeVisible();
    const passages = page.getByRole('region', { name: 'Passages estimés' });
    await expect(passages.getByRole('row', { name: '10 50:00' })).toBeVisible();

    const essai = page.getByRole('region', { name: 'Résultat de test' });
    await essai.getByLabel('Distance du test (km)').fill('10');
    await essai.getByLabel('Durée du test').fill('42:00');
    await essai.getByRole('button', { name: 'Enregistrer le test' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Test enregistré' })).toBeVisible();
    await expect(page.getByText('En attente de validation humaine')).toBeVisible();
    await expect(page.getByText('10 km · 10 km')).toHaveCount(0);
    await expect(page.getByText(/estimation/i).first()).toBeVisible();
    await verifierAccessibilite(page);

    // Une saisie erronée se retire, et l'écran le dit.
    await essai.getByRole('button', { name: /^Retirer .*42:00/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saisie retirée' })).toBeVisible();
    await expect(essai.getByText('Aucun test enregistré.')).toBeVisible();
    await essai.getByLabel('Distance du test (km)').fill('301');
    await essai.getByLabel('Durée du test').fill('42:00');
    await essai.getByRole('button', { name: 'Enregistrer le test' }).click();
    await expect(page.getByText('jusqu’à 300').first()).toBeVisible();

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
