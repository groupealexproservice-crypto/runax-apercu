import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

/**
 * Chaque page de l'équipe à adresse fixe, lue dans app/ : une page neuve entre ici d'elle-même. Accessibilité dans les deux
 * thèmes, rien de coupé (à 320 px aussi, sur téléphone), et la page entière parcourue au clavier. Les états remplis de ces
 * pages (un signalement, un stage, une demande) sont lus par les parcours qui les créent.
 */
const PAGES = readdirSync('app/administration', { recursive: true, encoding: 'utf8' })
  .filter((fichier) => /(?:^|[\\/])page\.tsx$/.test(fichier) && !fichier.includes('['))
  .map((fichier) => `/administration/${fichier.replaceAll('\\', '/')}`.replace(/\/page\.tsx$/, ''))
  .sort();

test('chaque page de l’équipe se lit et se parcourt au clavier, sur ordinateur et sur téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  expect(PAGES.length).toBeGreaterThan(15);
  const adresse = `admin-acces-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'acces-eq', {}, adresse);
  await confirmerAdresseMembre(page, pseudo, adresse);
  for (const chemin of PAGES) {
    await test.step(chemin, async () => {
      expect((await page.goto(chemin))?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await verifierAccessibilite(page);
      expect(await defautsAuClavier(page)).toEqual([]);
    });
  }
  await contexte.close();
});
