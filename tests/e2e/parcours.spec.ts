import { expect, test } from '@playwright/test';
import { sitePages } from '../../lib/navigation';
import { refuserTemoins, verifierAccessibilite } from './controles';

test.describe('Pages publiées : réponse et accessibilité', () => {
  for (const page of sitePages) {
    test(`${page.href} répond 200 sans violation WCAG 2.2 AA`, async ({ page: navigateur }) => {
      const reponse = await navigateur.goto(page.href);
      expect(reponse?.status()).toBe(200);
      await verifierAccessibilite(navigateur);
    });
  }
});

test('une adresse inconnue renvoie la page 404', async ({ page }) => {
  const reponse = await page.goto('/cette-page-nexiste-pas');
  expect(reponse?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
});

test('le bandeau de témoins disparaît après un refus et reste fermé au rechargement', async ({ page }) => {
  await page.goto('/');
  await refuserTemoins(page);
  await page.reload();
  await expect(page.locator('section.cookie')).toHaveCount(0);
});

test('l’assistant est désactivé par défaut et ne propose que la recherche de pages', async ({ page }) => {
  await page.goto('/');
  // Le bandeau de témoins recouvre le bouton de l’assistant sur téléphone : on le refuse d'abord.
  await refuserTemoins(page);
  await page.getByRole('button', { name: /^Assistant/ }).click();
  await expect(page.getByText(/^L'assistant n'est pas encore activé\./)).toBeVisible();
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('la sortie longue suit le jour choisi, le lundi compris, et la liste montre le jour du plan', async ({ page }) => {
  await page.goto('/entrainement/plans');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const jours = page.getByRole('group', { name: /^Jours disponibles/ });
  const longue = page.getByLabel('Jour de la sortie longue');
  await expect(longue.locator('option:checked')).toHaveText('Dimanche');
  // Le jour de la sortie longue décoché : la liste montre le dernier jour coché, celui que le plan prendra.
  await jours.getByLabel('Dimanche').uncheck();
  await expect(longue.locator('option:checked')).toHaveText('Samedi');
  await jours.getByLabel('Dimanche').check();
  await expect(longue.locator('option:checked')).toHaveText('Dimanche');
  // Le lundi (premier jour de la semaine) se choisit comme les autres.
  await jours.getByLabel('Lundi').check();
  await longue.selectOption({ label: 'Lundi' });
  await page.getByRole('button', { name: /Générer le plan/ }).click();
  const semaines = page.locator('article.plan-semaine');
  await expect(semaines).toHaveCount(8);
  await expect(semaines.first().locator('li strong').first()).toHaveText('Lundi : Sortie longue');
  await expect(semaines.first().locator('li strong').filter({ hasText: 'Sortie longue' })).toHaveCount(1);
});

test('le calculateur d’allure donne une allure et des estimations', async ({ page }) => {
  await page.goto('/outils/allure');
  await page.getByLabel('Temps réalisé').fill('25:00');
  await expect(page.locator('.outil__resultat').first()).toHaveText('5:00 /km');
  await expect(page.getByRole('table')).toContainText('Marathon');
  const temps = page.getByLabel('Temps réalisé');
  for (const invalide of ['9'.repeat(309), '9'.repeat(307), '72:00:01', '0']) {
    await temps.fill(invalide);
    await expect(page.locator('main [role="alert"]')).toContainText('1 seconde à 72 heures');
    await expect(temps).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('.outil__resultat')).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
  }
  await temps.fill('25:00');
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
  await expect(page.locator('.outil__resultat').first()).toHaveText('5:00 /km');
  await expect(page.getByRole('table')).toContainText('Marathon');
  const distance = page.getByLabel('Distance réalisée');
  await expect(distance.locator('option')).toHaveCount(8);
  await distance.selectOption('10km');
  await expect(page.locator('.outil__resultat').first()).toHaveText('2:30 /km');
  // Une valeur hors de la liste, injectée dans le contrôle, ne doit pas sélectionner silencieusement le 5 km.
  await distance.evaluate((element) => {
    const option = document.createElement('option');
    option.value = 'Infinity';
    option.textContent = 'Distance corrompue';
    element.append(option);
  });
  await distance.selectOption('Infinity');
  await expect(page.locator('main [role="alert"]')).toHaveText('Choisissez une distance dans la liste.');
  await expect(distance).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.outil__resultat')).toHaveCount(0);
  await expect(page.getByRole('table')).toHaveCount(0);
  await distance.selectOption('5km');
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
  await expect(page.locator('.outil__resultat').first()).toHaveText('5:00 /km');
});

test('le générateur de plan affiche la mention « Exemple » et le plan', async ({ page }) => {
  await page.goto('/entrainement/plans');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: /Générer le plan/ }).click();
  await expect(page.getByText('Exemple : à valider par un entraîneur')).toBeVisible();
  await expect(page.locator('article.plan-semaine')).toHaveCount(8);
});
