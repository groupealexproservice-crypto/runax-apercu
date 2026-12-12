import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { sitePages } from '../../lib/navigation';

test.describe('Pages publiées : réponse et accessibilité', () => {
  for (const page of sitePages) {
    test(`${page.href} répond 200 sans violation WCAG 2.2 AA`, async ({ page: navigateur }) => {
      const reponse = await navigateur.goto(page.href);
      expect(reponse?.status()).toBe(200);
      const resultat = await new AxeBuilder({ page: navigateur })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(resultat.violations).toEqual([]);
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
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await expect(page.locator('section.cookie')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('section.cookie')).toHaveCount(0);
});

test('Alex est désactivé par défaut et ne propose que la recherche de pages', async ({ page }) => {
  await page.goto('/');
  // Le bandeau de témoins recouvre le bouton Alex sur téléphone : on le refuse d'abord.
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await page.getByRole('button', { name: /^Alex/ }).click();
  await expect(page.getByText(/pas encore activé/)).toBeVisible();
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('le calculateur d’allure donne une allure et des estimations', async ({ page }) => {
  await page.goto('/outils/allure');
  await page.getByLabel('Temps réalisé').fill('25:00');
  // ÉCHEC VOLONTAIRE (A4) : valeur fausse pour vérifier que la CI échoue. Annulé au commit suivant.
  await expect(page.locator('.outil__resultat').first()).toHaveText('4:59 /km');
  await expect(page.getByRole('table')).toContainText('Marathon');
});

test('le générateur de plan affiche la mention « Exemple » et le plan', async ({ page }) => {
  await page.goto('/entrainement/plans');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: /Générer le plan/ }).click();
  await expect(page.getByText('Exemple : à valider par un entraîneur')).toBeVisible();
  await expect(page.locator('article.plan-semaine')).toHaveCount(8);
});
