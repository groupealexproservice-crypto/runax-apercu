import { expect, test, type Page } from '@playwright/test';
import {
  ANCIENNE_CLE_THEME,
  autreTheme,
  CLE_THEME,
  COULEUR_BARRE,
  THEME_PAR_DEFAUT,
  type Theme,
} from '../../lib/theme';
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
  await attendreTheme(page, 'clair');

  await changer('Thème sombre');
  await attendreTheme(page, 'sombre');
  await expect(page.getByRole('button', { name: 'Thème clair', exact: true })).toBeVisible();
  await page.reload();
  await attendreTheme(page, 'sombre');

  await page.goto('/cette-page-nexiste-pas');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await attendreTheme(page, 'sombre');

  await changer('Thème clair');
  await attendreTheme(page, 'clair');
  await page.goto('/outils');
  await attendreTheme(page, 'clair');
});

test('le thème gardé est posé avant que l’application démarre', async ({ page }) => {
  await page.addInitScript((cle) => localStorage.setItem(cle, 'sombre'), CLE_THEME);
  // Aucun script de l'application : seul celui de la page, lu avant le premier affichage, peut poser le thème.
  await page.route('**/_next/static/**/*.js', (route) => route.abort());
  await page.goto('/outils');
  await attendreTheme(page, 'sombre');
});

test('un thème choisi avant le nom RUNAX est repris, puis gardé sous la nouvelle clé', async ({ page }) => {
  const choisi = autreTheme(THEME_PAR_DEFAUT);
  await page.goto('/outils');
  await page.evaluate(([cle, theme]) => localStorage.setItem(cle!, theme!), [ANCIENNE_CLE_THEME, choisi]);
  await page.reload();
  await attendreTheme(page, choisi);
  const cles = () =>
    page.evaluate(
      ([avant, apres]) => [localStorage.getItem(avant!), localStorage.getItem(apres!)],
      [ANCIENNE_CLE_THEME, CLE_THEME],
    );
  expect(await cles()).toEqual([null, choisi]);
  await page.reload();
  await attendreTheme(page, choisi);
});

test('un choix illisible laisse le thème de départ', async ({ page }) => {
  await page.addInitScript((cle) => localStorage.setItem(cle, 'vert'), CLE_THEME);
  await page.goto('/outils');
  await attendreTheme(page, THEME_PAR_DEFAUT);
});
