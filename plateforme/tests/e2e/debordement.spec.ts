import { expect, test } from '@playwright/test';
import { largeursMobiles, routes } from './routes';

test.describe('aucun débordement horizontal sur mobile', () => {
  for (const route of routes) {
    test(route, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'Vérifié une fois, en profil mobile');
      for (const largeur of largeursMobiles) {
        await page.setViewportSize({ width: largeur, height: 800 });
        await page.goto(route);
        const mesure = await page.evaluate(() => ({
          contenu: document.documentElement.scrollWidth,
          fenetre: window.innerWidth,
        }));
        expect(mesure.contenu, `${route} à ${largeur} px`).toBeLessThanOrEqual(mesure.fenetre);
      }
    });
  }
});
