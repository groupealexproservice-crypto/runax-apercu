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
  // La formule promet trop au marathon : la page le dit, et mène à la fourchette et à sa source.
  const avertissement = page.getByText('Au marathon, ce calcul est trop rapide pour la plupart des gens.');
  await expect(avertissement).toBeVisible();
  await page.getByLabel('Distance réalisée').selectOption('marathon');
  await expect(avertissement).toHaveCount(0);
  await page.getByLabel('Distance réalisée').selectOption('10km');
  await avertissement.getByRole('link', { name: 'Performance Lab' }).click();
  await expect(page).toHaveURL(/\/performance-lab#methodes$/);
  await expect(page.locator('#methodes')).toBeVisible();
});

test('le générateur de plan affiche la mention « Exemple » et le plan', async ({ page }) => {
  await page.goto('/entrainement/plans');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: /Générer le plan/ }).click();
  await expect(page.getByText('Exemple : à valider par un entraîneur')).toBeVisible();
  await expect(page.locator('article.plan-semaine')).toHaveCount(8);
});
