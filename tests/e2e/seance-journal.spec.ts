import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { garderUnPlan, noterSortie } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Une sortie le jour d'une séance à répétitions ne la marque pas réalisée.
 * La page dit ce que le journal contient, en français et en anglais, et le relit après rechargement.
 */
test('séance à répétitions : une sortie du même jour reste partielle, FR/EN', async ({ browser }, testInfo) => {
  testInfo.setTimeout(180_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'seancej', bilingue);
  const jour = dateDuJour(new Date());
  try {
    const plan = await garderUnPlan(page);
    await page.goto(plan);
    await page.getByLabel('Date de la séance').fill(jour);
    await page.getByLabel('Nombre de répétitions').fill('4');
    await page.getByLabel('Distance d’une répétition, en mètres').fill('400');
    await page.getByLabel('Récupération entre deux répétitions, en secondes').fill('90');
    await page.getByLabel('Allure visée, par kilomètre').fill('5:00');
    await page.getByRole('button', { name: 'Ajouter la séance' }).click();
    await expect(page.getByText('Séance ajoutée. Aucune allure n’a été modifiée automatiquement.')).toBeVisible();
    await expect(
      page.getByText('Journal ce jour : aucune course enregistrée. Les répétitions ne sont pas confirmées.'),
    ).toBeVisible();

    await noterSortie(page, { titre: 'Footing autre', date: jour, km: '3', duree: '18:00', effort: '4' });
    await page.goto(plan);
    const seances = page.getByRole('region', { name: 'Séances à répétitions' });
    await expect(seances).toContainText('Prévue');
    await expect(seances).toContainText('4 répétitions de 400 m');
    await expect(seances.getByText('Réalisée')).toHaveCount(0);
    await expect(seances).toContainText('Journal ce jour : 3 km en 18:00. Les répétitions ne sont pas confirmées.');
    await page.reload();
    await expect(page.getByRole('region', { name: 'Séances à répétitions' })).toContainText(
      'Journal ce jour : 3 km en 18:00. Les répétitions ne sont pas confirmées.',
    );

    await page.goto(`/en${plan}`);
    const sessions = page.getByRole('region', { name: 'Interval sessions' });
    await expect(sessions).toContainText('Planned');
    await expect(sessions).toContainText('4 repetitions of 400 m');
    await expect(sessions.getByText('Done', { exact: true })).toHaveCount(0);
    await expect(sessions).toContainText('Log that day: 3 km in 18:00. The repetitions are not confirmed.');
  } finally {
    await contexte.close();
  }
});
