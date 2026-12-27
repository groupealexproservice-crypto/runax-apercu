import { expect, test, type Page } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { ouvrirMembre } from './membres';

const SIGNAL_RPE = 'Au moins deux séances récentes ont un effort ressenti élevé.';
const RPE = 'Effort ressenti, de 1 à 10 (facultatif)';

async function nouvellesValeurs(page: Page, titre: string, distance: string, rpe: string) {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(dateDuJour(new Date()));
  await page.getByLabel('Titre').fill(titre);
  await page.getByLabel('Distance (km)').fill(distance);
  await page.getByLabel('Durée', { exact: true }).fill('30:00');
  await page.getByLabel(RPE).fill(rpe);
}

async function verifierSignal(page: Page, present: boolean) {
  for (const route of ['/mon-espace/intelligence', '/mon-espace/performance']) {
    await page.goto(route);
    const signal = page.getByRole('main').getByText(SIGNAL_RPE, { exact: true });
    await expect(signal).toHaveCount(present ? 1 : 0);
  }
}

test('SCI-01 : formulaire et deux espaces gardent les signaux RPE cohérents après correction', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const membre = await ouvrirMembre(browser, testInfo, 'sci01');
  const page = membre.page;
  try {
    await nouvellesValeurs(page, 'Première course SCI-01', '5,5', '8');
    await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Première course SCI-01');
    await verifierSignal(page, false);

    // Les entrées hors domaine doivent être refusées par l'action réelle, bien avant la lecture scientifique.
    await nouvellesValeurs(page, 'Deuxième course SCI-01', '0', '11');
    await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
    await expect(page.getByLabel(RPE)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Distance (km)')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/mon-espace\/sorties\/nouvelle$/);
    await verifierSignal(page, false);

    await nouvellesValeurs(page, 'Deuxième course SCI-01', '7,1', '8');
    await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deuxième course SCI-01');
    const deuxieme = new URL(page.url()).pathname;
    await verifierSignal(page, true);

    await page.goto(`${deuxieme}/modifier`);
    await page.getByLabel(RPE).fill('7');
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deuxième course SCI-01');
    await verifierSignal(page, false);
  } finally {
    await membre.contexte.close();
  }
});
