import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { defautsAuClavier, verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

/**
 * Chaque page de l'équipe à adresse fixe, lue dans app/ : une page neuve entre ici d'elle-même. Accessibilité dans les deux
 * thèmes, rien de coupé (à 320 px aussi, sur téléphone), et la page entière parcourue au clavier. Les états remplis de ces
 * pages (un signalement, un stage, une demande) sont lus par les parcours qui les créent. Une page fautive ne cache pas les
 * suivantes : tous les défauts se lisent dans un seul passage.
 */
const PAGES = readdirSync('app/administration', { recursive: true, encoding: 'utf8' })
  .filter((fichier) => /(?:^|[\\/])page\.tsx$/.test(fichier) && !fichier.includes('['))
  .map((fichier) => `/administration/${fichier.replaceAll('\\', '/')}`.replace(/\/page\.tsx$/, ''))
  .sort();
/** Espace fermé dans la configuration livrée : la page n'existe pour personne. organisations-ouvertes.spec.ts la lit ouverte. */
const FERMEES = ['/administration/organisations'];

test('chaque page de l’équipe se lit et se parcourt au clavier, sur ordinateur et sur téléphone', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  expect(PAGES.length).toBeGreaterThan(15);
  expect(PAGES).toEqual(expect.arrayContaining(FERMEES));
  const adresse = `admin-acces-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'acces-eq', {}, adresse);
  await confirmerAdresseMembre(page, pseudo, adresse);
  const fautives: string[] = [];
  for (const chemin of PAGES) {
    const visite = test.step(chemin, async () => {
      const fermee = FERMEES.includes(chemin);
      expect((await page.goto(chemin))?.status()).toBe(fermee ? 404 : 200);
      if (fermee) return;
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await verifierAccessibilite(page);
      expect(await defautsAuClavier(page)).toEqual([]);
    });
    await visite.catch((erreur: Error) => fautives.push(`${chemin} : ${erreur.message}`));
  }
  expect(fautives).toEqual([]);
  await contexte.close();
});
