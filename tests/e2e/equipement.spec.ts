import { expect, test } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

test('une paire ajoutée reçoit les kilomètres d’une sortie, change depuis la sortie, puis se range', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'equip', { baseURL: SERVEUR });
  try {
    await page.goto('/mon-espace/sorties/nouvelle');
    await page.getByLabel('Date').fill(dateDuJour(new Date()));
    await page.getByLabel('Titre').fill('Sortie fictive équipement');
    await page.getByLabel('Distance (km)').fill('10');
    await page.getByLabel('Durée', { exact: true }).fill('50:00');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sortie fictive équipement');
    const sortie = page.url();

    await page.goto('/mon-espace/equipement');
    await expect(page.getByText('Aucune paire pour l’instant.')).toBeVisible();
    await page.getByRole('button', { name: 'Ajouter la paire' }).click();
    await expect(page.getByText(/^Donnez un nom à la paire/)).toBeVisible();
    await page.getByLabel('Nom de la paire').fill('Bleue de route');
    await page.getByLabel('Kilomètres déjà courus').fill('12,5');
    await page.getByRole('button', { name: 'Ajouter la paire' }).click();
    await expect(page.getByText('Bleue de route · 12,5 km · aucune sortie du journal')).toBeVisible();

    await page.getByRole('checkbox', { name: /Sortie fictive équipement/ }).check();
    await page.getByRole('button', { name: 'Enregistrer la paire' }).click();
    await expect(page.getByText('Bleue de route · 22,5 km · 1 sortie du journal')).toBeVisible();
    await verifierAccessibilite(page);

    await page.goto(sortie);
    await expect(page.getByLabel('Paire portée')).toHaveValue(/.+/);
    await page.getByLabel('Paire portée').selectOption({ label: 'Aucune paire' });
    await page.getByRole('button', { name: 'Enregistrer la paire' }).click();
    await expect(page.getByText('Paire retirée de cette sortie.')).toBeVisible();
    await verifierAccessibilite(page);

    await page.goto('/en/mon-espace/equipement');
    await expect(page.getByText('Bleue de route · 12.5 km · no runs in the journal')).toBeVisible();
    await page.getByRole('button', { name: 'Retire : Bleue de route' }).click();
    await expect(page.getByRole('heading', { name: 'Retired pairs' })).toBeVisible();
    await expect(page.getByText('No pairs yet.')).toBeVisible();
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
