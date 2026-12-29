import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Liste d'étiquettes gardée par la personne (docs/nutrition.md) : enregistrée dans un fichier de son appareil, reprise plus
 * tard, dans l'autre langue aussi. Le site ne reçoit rien. L'addition elle-même : calendrier-nutrition.spec.ts.
 */
const ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}/en/outils/nutrition`;
const groupe = (page: Page, nom: string) => page.getByRole('group', { name: nom, exact: true });
const statut = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });

/** Tout ce que la page envoie, hors simple lecture. */
function ecouterEnvois(page: Page): string[] {
  const envois: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') envois.push(r.url());
  });
  return envois;
}

test('une liste s’enregistre sur l’appareil et se reprend, sans que le site reçoive rien', async ({ page }) => {
  await page.goto('/outils/nutrition');
  await refuserTemoins(page);
  const envois = ecouterEnvois(page);
  const enregistrer = page.getByRole('button', { name: 'Enregistrer la liste' });
  await enregistrer.click();
  await expect(statut(page, 'Écrivez d’abord au moins un aliment.')).toBeVisible();

  await page.getByLabel('Nom (facultatif)').fill('Gel fictif');
  const gel = groupe(page, 'Gel fictif');
  await gel.getByLabel('Quantité prise (g)').fill('40');
  await gel.getByLabel('Glucides (g)').fill('60,5');
  await allerAuClavier(page, enregistrer);
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  await expect(statut(page, 'Liste enregistrée sur votre appareil : 1 aliment.')).toBeVisible();
  expect(fichier.suggestedFilename()).toMatch(/^etiquettes-\d{4}-\d{2}-\d{2}\.csv$/);
  const chemin = await fichier.path();
  expect(await readFile(chemin, 'utf8')).toContain('\r\nGel fictif;40;g;100;60,5;;;;;\r\n');
  await verifierAccessibilite(page);

  await page.reload();
  await expect(groupe(page, 'Aliment ou boisson 1').getByLabel('Glucides (g)')).toHaveValue('');
  const reprendre = page.getByLabel('Reprendre une liste enregistrée ici');
  await reprendre.setInputFiles(chemin);
  await expect(statut(page, 'Liste reprise : 1 aliment.')).toBeVisible();
  await expect(gel.getByLabel('Quantité prise (g)')).toHaveValue('40');
  await expect(gel.getByLabel('Sodium (mg)')).toHaveValue('');
  const ligne = (nom: string) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: nom }) });
  await expect(ligne('Glucides')).toContainText(/24,2\sg/);
  await expect(ligne('Sodium')).toContainText('Données insuffisantes');

  // Le même fichier une seconde fois : il s'ajoute. Un autre fichier : refusé, et rien ne bouge.
  await reprendre.setInputFiles(chemin);
  await expect(gel).toHaveCount(2);
  await reprendre.setInputFiles({ name: 'autre.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b\n1;2\n') });
  await expect(statut(page, 'Ce fichier n’est pas une liste enregistrée ici')).toBeVisible();
  await expect(gel).toHaveCount(2);
  await verifierAccessibilite(page);
  expect(envois).toEqual([]);
});

test('en anglais, une liste enregistrée en français se reprend', async ({ page }) => {
  await page.goto(ANGLAIS);
  await refuserTemoins(page, 'Reject all');
  const envois = ecouterEnvois(page);
  await page.getByLabel('Open a list saved here').setInputFiles({
    name: 'etiquettes-2026-12-28.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      '\ufeffAliment ou boisson;Quantité prise;Unité;Valeurs pour;Glucides (g);Sucres (g);Protéines (g);Lipides (g);Fibres (g);Sodium (mg)\r\nBoisson fictive;500;mL;250;5;;;;;10\r\n',
    ),
  });
  await expect(statut(page, 'List opened: 1 food.')).toBeVisible();
  await expect(groupe(page, 'Boisson fictive').getByLabel('Amount taken (mL)')).toHaveValue('500');
  await expect(page.getByRole('row').filter({ hasText: 'Sodium' })).toContainText(/20\smg/);
  const [fichier] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save the list' }).click(),
  ]);
  expect(fichier.suggestedFilename()).toMatch(/^labels-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(await readFile(await fichier.path(), 'utf8')).toContain('\r\nBoisson fictive,500,mL,250,5,,,,,10\r\n');
  await verifierAccessibilite(page);
  expect(envois).toEqual([]);
});
