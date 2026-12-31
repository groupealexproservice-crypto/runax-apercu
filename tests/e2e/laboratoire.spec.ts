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
    const profil = page.getByRole('region', { name: 'Profil du laboratoire' });
    await profil.getByLabel('Discipline').selectOption('route');
    await profil.getByLabel('Objectif du laboratoire').fill('10 km');
    await page.getByRole('button', { name: 'Enregistrer le profil du laboratoire' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Profil du laboratoire enregistré' })).toBeVisible();
    await expect(page.getByText('Route · 10 km')).toBeVisible();
    const mesure = page.getByRole('region', { name: 'Mesure du laboratoire' });
    await mesure.getByLabel('Valeur', { exact: true }).fill('4:06');
    await mesure.getByRole('button', { name: 'Enregistrer la mesure' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Mesure enregistrée' })).toBeVisible();
    await expect(page.getByText('Allure · 246 s/km')).toBeVisible();
    await mesure.getByLabel('Nouvelle valeur').fill('240');
    await mesure.getByRole('button', { name: 'Corriger la mesure' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Mesure corrigée' })).toBeVisible();
    await expect(page.getByText('Allure · 240 s/km')).toBeVisible();
    await mesure.getByRole('button', { name: 'Retirer cette mesure' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Mesure retirée de la liste' })).toBeVisible();
    await expect(page.getByText('Aucune mesure enregistrée.')).toBeVisible();
    await mesure.getByLabel('Valeur', { exact: true }).fill('246');
    await mesure.getByRole('button', { name: 'Enregistrer la mesure' }).click();
    await expect(page.getByText('Allure · 246 s/km')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Route · 10 km')).toBeVisible();
    await page.goto('/mon-espace/intelligence');
    await expect(page.getByText('Profil du laboratoire : Route · 10 km.')).toBeVisible();
    await page.goto('/mon-espace/performance');
    const prevu = page.getByRole('region', { name: 'Séance prévue' });
    await prevu.getByLabel('Durée prévue').fill('41:00');
    await prevu.getByLabel('Distance prévue (km)').fill('10');
    await page.getByRole('button', { name: 'Enregistrer la séance prévue' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Séance prévue enregistrée' })).toBeVisible();
    await expect(page.getByText(`prévu 41:00 · 10 km`)).toBeVisible();
    await page.goto('/mon-espace');
    await expect(page.getByText('Séance prévue au laboratoire aujourd’hui : 41:00 · 10 km.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Séance prévue au laboratoire aujourd’hui : 41:00 · 10 km.')).toBeVisible();
    await page.goto('/mon-espace/performance');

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

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/mon-espace/performance');
    const enregistrerMesure = page.getByRole('button', { name: 'Enregistrer la mesure' });
    await enregistrerMesure.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      window.scrollBy(0, rect.top - 690);
    });
    await page.evaluate(() =>
      document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined,
    );
    const boutonMesure = await enregistrerMesure.boundingBox();
    const assistant = await page.getByRole('button', { name: /^Assistant/ }).boundingBox();
    expect(boutonMesure).not.toBeNull();
    expect(assistant).not.toBeNull();
    const seCroisent =
      boutonMesure!.x < assistant!.x + assistant!.width &&
      assistant!.x < boutonMesure!.x + boutonMesure!.width &&
      boutonMesure!.y < assistant!.y + assistant!.height &&
      assistant!.y < boutonMesure!.y + boutonMesure!.height;
    expect(seCroisent).toBe(false);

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
