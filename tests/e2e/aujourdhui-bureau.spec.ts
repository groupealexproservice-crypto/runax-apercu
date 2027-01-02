import { randomBytes, randomInt } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { textesEspace } from '../../lib/i18n/textes/espace';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { PORT_LANGUES_E2E } from './serveurs';

for (const langue of ['fr', 'en'] as const) {
  test(`Aujourd'hui ${langue} : séance, repères et navigation à l'ordinateur`, async ({ browser }, info) => {
    test.skip(info.project.name === 'mobile', 'Les mêmes largeurs sont parcourues dans le contexte bureau.');
    const anglais = langue === 'en';
    const prefixe = anglais ? '/en' : '';
    const texte = textesEspace[langue].tableau;
    const contexte = await browser.newContext({
      baseURL: `http://localhost:${PORT_LANGUES_E2E}`,
      locale: anglais ? 'en-CA' : 'fr-CA',
      viewport: { width: 1440, height: 1024 },
      reducedMotion: 'reduce',
      extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
    });
    const page = await contexte.newPage();
    try {
      await page.goto(prefixe + '/mon-espace');
      await expect(page).toHaveURL(/\/compte\/connexion/);
      await page.goto(prefixe + '/compte/inscription');
      await refuserTemoins(page, anglais ? 'Reject all' : 'Tout refuser');
      const pseudo = 'test-bureau-' + randomBytes(5).toString('hex');
      await page.getByLabel(anglais ? 'Public username' : 'Pseudo public').fill(pseudo);
      await page.getByLabel(anglais ? 'Email' : 'Courriel').fill(pseudo + '@example.test');
      await page.getByLabel(anglais ? 'Password' : 'Mot de passe').fill(randomBytes(16).toString('base64url'));
      await page
        .getByLabel(anglais ? 'Country or region of residence' : 'Pays ou région de résidence')
        .selectOption('CA-QC');
      await page.getByLabel(anglais ? 'Date of birth' : 'Date de naissance').fill('1990-05-20');
      await page.getByLabel(anglais ? /I have read the privacy policy/ : /politique de confidentialité/).check();
      await page.getByRole('button', { name: anglais ? 'Create my account' : 'Créer mon compte' }).click();
      await expect(page).toHaveURL(/\/mon-espace$/);
      await expect(page.locator('html')).toHaveAttribute('lang', anglais ? 'en-CA' : 'fr-CA');

      const carte = (nom: string) =>
        page.locator('article').filter({ has: page.getByRole('heading', { name: nom, exact: true }) });
      const seance = carte(texte.seance.titre);
      const volume = carte(texte.volume.titre);
      await expect(volume).toContainText(texte.volume.vide);
      await expect(carte(texte.bilan.titre)).toBeVisible();
      const menu = page.locator('nav.menu-espace');
      await expect(menu.locator('a[aria-current="page"]').first()).toHaveAttribute('href', prefixe + '/mon-espace');

      // Mesurer les deux cartes dans la même image, après le réagencement de la fenêtre.
      const mesurer = () =>
        seance.evaluate((carte, titreVolume) => {
          const tableau = carte.closest('.runax-dashboard')!;
          const volume = [...tableau.querySelectorAll('h2')]
            .find((titre) => titre.textContent === titreVolume)!
            .closest('article')!;
          const rectangle = (element: Element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return { x, y, width, height };
          };
          return { debut: rectangle(carte), reperes: rectangle(volume) };
        }, texte.volume.titre);

      for (const largeur of [390, 768, 1024, 1280, 1440, 1920]) {
        await test.step(`Disposition à ${largeur} px`, async () => {
          await page.setViewportSize({ width: largeur, height: 1024 });
          await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur + 1);
          if (largeur < 1024) {
            const { debut, reperes } = await mesurer();
            expect(reperes.y).toBeGreaterThanOrEqual(debut.y + debut.height);
          } else {
            await expect
              .poll(async () => {
                const { debut, reperes } = await mesurer();
                return Math.abs(debut.y - reperes.y);
              })
              .toBeLessThanOrEqual(1);
            const { debut, reperes } = await mesurer();
            expect(debut.x + debut.width).toBeLessThan(reperes.x);
            expect(debut.width).toBeGreaterThan(reperes.width);
            expect(reperes.width).toBeGreaterThan(220);
            const rail = (await menu.boundingBox())!;
            expect(rail.x + rail.width).toBeLessThan(debut.x);
          }
          if (largeur === 1920)
            expect((await page.locator('.runax-dashboard').boundingBox())!.width).toBeGreaterThan(1344);
        });
      }

      await page.setViewportSize({ width: 1440, height: 1024 });
      await verifierAccessibilite(page);
      if (process.env.RUNAX_QA_CAPTURES === '1') {
        await page.screenshot({ path: info.outputPath(`aujourdhui-${langue}-1440.png`), animations: 'disabled' });
      }
      const ajouter = seance.getByRole('link', { name: texte.ajouter, exact: true });
      await page.reload();
      await allerAuClavier(page, ajouter);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/mon-espace\/sorties\/nouvelle$/);
      const titreSortie = anglais ? 'Synthetic test run' : 'Sortie de test fictive';
      await page.getByLabel(anglais ? 'Run date' : 'Date de la sortie', { exact: true }).fill(dateDuJour(new Date()));
      await page.getByLabel(anglais ? 'Title (optional)' : 'Titre').fill(titreSortie);
      await page.getByLabel('Distance (km)', { exact: true }).fill('5');
      await page.getByLabel(anglais ? 'Duration' : 'Durée', { exact: true }).fill('30:00');
      await page.getByRole('button', { name: anglais ? 'Save the run' : 'Enregistrer la sortie' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titreSortie);
      await page.goto(prefixe + '/mon-espace');
      await expect(seance).toContainText(titreSortie);
      await expect(carte(texte.suivi.titre)).toContainText(anglais ? ', 1 run.' : ', 1 course.');
    } finally {
      await contexte.close();
    }
  });
}
