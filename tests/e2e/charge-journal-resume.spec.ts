import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { lundiDe } from '../../lib/domain/performance';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

test('résumé charge journal FR/EN : couverture, édition et comptes séparés', async ({ browser }, testInfo) => {
  testInfo.setTimeout(120_000);
  const baseURL = `http://localhost:${PORT_LANGUES_E2E}`;
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'charger', { baseURL });
  try {
    const jour = dateDuJour(new Date());
    const lundi = lundiDe(jour)!;
    const bloc = page.locator('section[aria-labelledby="journal-titre"]');
    const verifier = async (duree: string, chargeFr: string, chargeEn: string, connus: string) => {
      for (const fr of [true, false]) {
        await page.goto(fr ? '/espaces/performance' : '/en/espaces/performance');
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('lang', fr ? 'fr-CA' : 'en-CA');
        for (const texte of fr
          ? [
              `Durée enregistrée (toutes activités admissibles) : ${duree}.`,
              `Charge RPE estimée (points) : ${chargeFr}.`,
              `Activités avec charge calculable : ${connus}.`,
            ]
          : [
              `Recorded duration (all eligible activities): ${duree}.`,
              `Estimated RPE load (points): ${chargeEn}.`,
              `Activities with calculable load: ${connus}.`,
            ]) {
          await expect(bloc.getByText(texte, { exact: true })).toBeVisible();
        }
      }
    };
    await verifier('0:00', 'aucune activité admissible au calcul', 'no activity eligible for calculation', '0/0');
    const ajouter = async (date: string, titre: string, sport: 'course' | 'marche', km: string, effort: string) => {
      await page.goto('/mon-espace/sorties/nouvelle');
      await page.getByLabel('Date de la sortie').fill(date);
      await page.getByLabel('Titre (facultatif)').fill(titre);
      await page.getByLabel('Activité', { exact: true }).selectOption(sport);
      await page.getByLabel('Distance (km)').fill(km);
      await page.getByLabel('Durée', { exact: true }).fill('30:00');
      await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)').fill(effort);
      await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      return page.url();
    };
    await ajouter(ajouterJoursIso(lundi, -1), 'Hors semaine', 'course', '6', '10');
    const marche = await ajouter(lundi, 'Marche de la semaine', 'marche', '2,5', '');
    const course = await ajouter(jour, 'Course de la semaine', 'course', '5', '5');
    const copie = await ajouter(jour, 'Copie de la course', 'course', '5', '5');
    await verifier('1:00:00', '150 (charge partielle connue)', '150 (known partial load)', '1/2');

    const modifier = async (url: string, effort: string) => {
      await page.goto(url + '/modifier');
      await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)').fill(effort);
      await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
      await expect(page).toHaveURL(url);
    };
    await modifier(marche, '3');
    await verifier('1:00:00', '240', '240', '2/2');
    await modifier(marche, '');
    await verifier('1:00:00', '150 (charge partielle connue)', '150 (known partial load)', '1/2');
    await modifier(course, '');
    await modifier(copie, '');
    await verifier('1:00:00', 'charge indisponible', 'load unavailable', '0/2');

    const autre = await ouvrirMembre(browser, testInfo, 'chargeb', { baseURL });
    try {
      await autre.page.goto('/en/espaces/performance');
      await autre.page.reload();
      await expect(
        autre.page.getByText('Recorded duration (all eligible activities): 0:00.', { exact: true }),
      ).toBeVisible();
      await expect(
        autre.page.getByText('Estimated RPE load (points): no activity eligible for calculation.', { exact: true }),
      ).toBeVisible();
    } finally {
      await autre.contexte.close();
    }
  } finally {
    await contexte.close();
  }
});
