import { expect, test, type Page } from '@playwright/test';
import { CLE_THEME, COULEUR_BARRE, type Theme } from '../../lib/theme';
import { refuserTemoins } from './controles';

/**
 * Choix du thème : gardé par le navigateur, posé avant le premier affichage, y compris sur la page introuvable, que
 * Next.js rend dans le navigateur. Le contraste des deux thèmes est contrôlé à chaque écran des parcours (controles.ts).
 */

async function attendreTheme(page: Page, theme: Theme): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  // Le navigateur prend la première balise `theme-color` du document.
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', COULEUR_BARRE[theme]);
}

test('le thème choisi reste au rechargement et sur la page introuvable', async ({ page }, testInfo) => {
  // Sur téléphone, le bouton est dans le menu.
  const changer = async (nom: string) => {
    if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    await page.getByRole('button', { name: nom, exact: true }).click();
  };
  await page.goto('/');
  await refuserTemoins(page);
  await attendreTheme(page, 'sombre');

  await changer('Thème clair');
  await attendreTheme(page, 'clair');
  await expect(page.getByRole('button', { name: 'Thème sombre', exact: true })).toBeVisible();
  await page.reload();
  await attendreTheme(page, 'clair');

  await page.goto('/cette-page-nexiste-pas');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await attendreTheme(page, 'clair');

  await changer('Thème sombre');
  await attendreTheme(page, 'sombre');
  await page.goto('/outils');
  await attendreTheme(page, 'sombre');
});

test('le thème gardé est posé avant que l’application démarre', async ({ page }) => {
  await page.addInitScript((cle) => localStorage.setItem(cle, 'clair'), CLE_THEME);
  // Aucun script de l'application : seul celui de la page, lu avant le premier affichage, peut poser le thème.
  await page.route('**/_next/static/**/*.js', (route) => route.abort());
  await page.goto('/outils');
  await attendreTheme(page, 'clair');
});

test('un choix illisible laisse le thème de départ', async ({ page }) => {
  await page.addInitScript((cle) => localStorage.setItem(cle, 'vert'), CLE_THEME);
  await page.goto('/outils');
  await attendreTheme(page, 'sombre');
});
