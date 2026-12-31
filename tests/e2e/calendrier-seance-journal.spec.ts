import { expect, test } from '@playwright/test';
import { lundiDeLaSemaine } from '../../lib/domain/calendrier-plan';
import { dateDuJour } from '../../lib/domain/validation';
import { garderUnPlan, noterSortie } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Le calendrier du plan doit montrer une séance à répétitions et lire le journal
 * sans la marquer réalisée, en français et en anglais.
 */
test('calendrier du plan : une séance à répétitions reste prévue après une sortie, FR/EN', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'calrep', bilingue);
  const jour = dateDuJour(new Date());
  const lundi = lundiDeLaSemaine(jour) ?? jour;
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

    await noterSortie(page, { titre: 'Footing autre', date: jour, km: '3', duree: '18:00', effort: '4' });
    await page.goto(`${plan}/calendrier?debut=${lundi}`);
    const repetitions = page.getByRole('region', { name: 'Séances à répétitions' });
    await expect(repetitions).toBeVisible();
    await expect(repetitions).toContainText('Prévue');
    await expect(repetitions).toContainText('4 répétitions de 400 m');
    await expect(repetitions.getByText('Réalisée')).toHaveCount(0);
    await expect(repetitions).toContainText('Journal ce jour : 3 km en 18:00. Les répétitions ne sont pas confirmées.');
    await page.reload();
    await expect(page.getByRole('region', { name: 'Séances à répétitions' })).toContainText(
      'Journal ce jour : 3 km en 18:00. Les répétitions ne sont pas confirmées.',
    );

    await page.goto(`/en${plan}/calendrier?debut=${lundi}`);
    const sessions = page.getByRole('region', { name: 'Interval sessions' });
    await expect(sessions).toContainText('Planned');
    await expect(sessions).toContainText('4 repetitions of 400 m');
    await expect(sessions.getByText('Done', { exact: true })).toHaveCount(0);
    await expect(sessions).toContainText('Log that day: 3 km in 18:00. The repetitions are not confirmed.');
  } finally {
    await contexte.close();
  }
});
