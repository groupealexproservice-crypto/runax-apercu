import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { garderUnPlan } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Formulaire d'une séance à répétitions : une distance ou une récupération qui n'est pas un entier est refusée,
 * la saisie reste, rien n'est écrit. Un entier s'enregistre et se relit, en français et en anglais.
 */
test('séance à répétitions : un nombre non entier est refusé, un entier persiste, FR/EN', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'seance', bilingue);
  const jour = dateDuJour(new Date());
  try {
    const plan = await garderUnPlan(page);
    await page.goto(plan);
    await expect(page.getByText('Aucune séance à répétitions dans ce plan.')).toBeVisible();

    await page.getByLabel('Date de la séance').fill(jour);
    await page.getByLabel('Nombre de répétitions').fill('4');
    await page.getByLabel('Distance d’une répétition, en mètres').fill('1000.5');
    await page.getByLabel('Récupération entre deux répétitions, en secondes').fill('90');
    await page.getByLabel('Allure visée, par kilomètre').fill('5:00');
    await page.getByRole('button', { name: 'Ajouter la séance' }).click();
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'Indiquez un nombre de répétitions, une distance et une récupération valides.' }),
    ).toBeVisible();
    await expect(page.getByLabel('Distance d’une répétition, en mètres')).toHaveValue('1000.5');
    await expect(page.getByText('Aucune séance à répétitions dans ce plan.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Aucune séance à répétitions dans ce plan.')).toBeVisible();

    await page.getByLabel('Date de la séance').fill(jour);
    await page.getByLabel('Nombre de répétitions').fill('4');
    await page.getByLabel('Distance d’une répétition, en mètres').fill('1000');
    await page.getByLabel('Récupération entre deux répétitions, en secondes').fill('90');
    await page.getByLabel('Allure visée, par kilomètre').fill('5:00');
    await page.getByRole('button', { name: 'Ajouter la séance' }).click();
    await expect(page.getByText('Séance ajoutée. Aucune allure n’a été modifiée automatiquement.')).toBeVisible();
    await expect(page.getByText('4 répétitions de 1000 m · allure visée 5:00 /km')).toBeVisible();
    await page.reload();
    await expect(page.getByText('4 répétitions de 1000 m · allure visée 5:00 /km')).toBeVisible();

    await page.goto(`/en${plan}`);
    await expect(page.getByRole('heading', { name: 'Interval sessions' })).toBeVisible();
    await expect(page.getByText('4 repetitions of 1000 m · target pace 5:00 /km')).toBeVisible();
    await page.getByLabel('Session date').fill(jour);
    await page.getByLabel('Number of repetitions').fill('4');
    await page.getByLabel('Distance of one repetition, in metres').fill('400.5');
    await page.getByLabel('Recovery between repetitions, in seconds').fill('90');
    await page.getByLabel('Target pace, per kilometre').fill('5:00');
    await page.getByRole('button', { name: 'Add the session' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Enter a valid number of repetitions, distance and recovery.' }),
    ).toBeVisible();
    await expect(page.getByLabel('Distance of one repetition, in metres')).toHaveValue('400.5');
    await expect(page.getByText('4 repetitions of 400.5 m')).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('4 repetitions of 1000 m · target pace 5:00 /km')).toBeVisible();
    await expect(page.getByText(/400\.5/)).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
