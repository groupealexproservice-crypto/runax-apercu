import { expect, test, type Locator, type Page } from '@playwright/test';
import { verifierAccessibilite } from './controles';
import { FICHIER_GPX, gpxFictif } from './fichiers';
import { ouvrirMembre } from './membres';

/**
 * Journal alimenté par plusieurs sources : la même sortie écrite à la main puis importée ne compte qu'une fois, et une
 * marche n'ajoute rien aux kilomètres courus. Sorties fictives.
 */

/** Kilomètres courus, sur l'accueil de Mon espace. */
function kilometres(page: Page): Locator {
  return page.locator('main .card', { hasText: 'Kilomètres courus' }).locator('.num');
}

async function choisirFichier(page: Page, buffer: Buffer): Promise<void> {
  await page.goto('/outils/import');
  await page.getByLabel('Utiliser les positions, dans ce navigateur seulement', { exact: true }).check();
  await page.getByLabel('Choisir un fichier GPX, TCX ou FIT').setInputFiles({ ...FICHIER_GPX, buffer });
  await expect(page.getByRole('heading', { name: 'Résumé de trace-fictive.gpx' })).toBeVisible();
}

test('la même sortie, écrite puis importée, reste au journal et ne compte qu’une fois ; la personne peut dire le contraire', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  // Appareil à Paris : l'heure et le jour de la sortie sont ceux que vit la personne.
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'journal', { timezoneId: 'Europe/Paris' });
  try {
    await page.goto('/mon-espace/sorties/nouvelle');
    await page.getByLabel('Date').fill('2026-12-10');
    await page.getByLabel('Titre').fill('Écrite à la main');
    await page.getByLabel('Distance (km)').fill('1,1');
    await page.getByLabel('Durée', { exact: true }).fill('5:10');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Écrite à la main');
    await expect(page.getByText(/^Départ à/)).toHaveCount(0);

    await choisirFichier(page, gpxFictif());
    await expect(page.getByText('Ce fichier ne dit pas de quelle activité il s’agit.')).toBeVisible();
    await expect(page.getByLabel('Date de la sortie')).toHaveValue('2026-12-10');
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('trace-fictive');
    await expect(page.getByText('Départ à 13 h 00 (heure de Paris).')).toBeVisible();
    await expect(page.getByText(/répète sans doute cette sortie\. Les deux restent au journal/)).toBeVisible();
    await verifierAccessibilite(page);

    await page.goto('/mon-espace');
    await expect(kilometres(page)).toHaveText('1,11 km');
    await page.goto('/mon-espace/sorties');
    const repetee = page.getByText('Répète une autre sortie : comptée une fois');
    await expect(repetee).toHaveCount(1);
    await verifierAccessibilite(page);

    // Deux sorties différentes : la réponse compte aussitôt, et se reprend.
    await page.getByRole('link', { name: 'Écrite à la main' }).click();
    await expect(page.getByText(/^Cette sortie répète sans doute trace-fictive\./)).toBeVisible();
    await page.getByRole('button', { name: 'Ce sont deux sorties différentes' }).click();
    await expect(page.getByText('Vous avez dit que cette sortie n’en répète pas une autre')).toBeVisible();
    await verifierAccessibilite(page);
    await page.goto('/mon-espace');
    await expect(kilometres(page)).toHaveText('2,21 km');
    await page.goto('/mon-espace/sorties');
    await expect(repetee).toHaveCount(0);
    await page.getByRole('link', { name: 'Écrite à la main' }).click();
    await page.getByRole('button', { name: 'Revenir sur cette réponse' }).click();
    await expect(page.getByRole('button', { name: 'Ce sont deux sorties différentes' })).toBeVisible();

    // Le même fichier, lui, est refusé : aucun doute possible.
    await choisirFichier(page, gpxFictif());
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Cette sortie est déjà dans le journal.' })).toBeVisible();
  } finally {
    await contexte.close();
  }
});

test('une marche lue dans un fichier entre au journal sans gonfler les kilomètres courus', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'marche');
  try {
    await choisirFichier(page, gpxFictif(9, 'walking'));
    await expect(page.getByText(/^Ce fichier décrit une marche\./)).toBeVisible();
    await expect(page.getByLabel('Activité')).toHaveValue('marche');
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('trace-fictive');
    await page.goto('/mon-espace');
    await expect(kilometres(page)).toHaveText('0 km');
  } finally {
    await contexte.close();
  }
});
