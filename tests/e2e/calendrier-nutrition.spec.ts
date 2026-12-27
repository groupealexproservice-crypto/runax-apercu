import { expect, test } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

// Le second serveur publie les deux langues.
const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
test.use({ baseURL: SERVEUR });

test('le calendrier montre une séance prévue et la course visée, dans les deux langues', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'cal', { baseURL: SERVEUR });
  try {
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByText('Rien de prévu pour l’instant.')).toBeVisible();
    await page.getByRole('link', { name: 'Prévoir une séance ou une course' }).click();
    const demain = ajouterJoursIso(dateDuJour(new Date()), 1);
    const prevu = page.getByRole('region', { name: 'Séance prévue' });
    await prevu.getByLabel('Date').fill(demain);
    await prevu.getByLabel('Durée prévue').fill('41:00');
    await page.getByRole('button', { name: 'Enregistrer la séance prévue' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Séance prévue enregistrée' })).toBeVisible();
    await page.goto('/mon-espace/calendrier');
    await expect(page.getByRole('listitem').filter({ hasText: 'Séance prévue · 41:00' })).toBeVisible();
    await verifierAccessibilite(page);
    await page.goto('/en/mon-espace/calendrier');
    await expect(page.getByRole('listitem').filter({ hasText: 'Planned session · 41:00' })).toBeVisible();
  } finally {
    await contexte.close();
  }
});

test('l’addition des étiquettes : somme exacte, valeur absente inconnue, rien d’envoyé ni de gardé', async ({
  page,
}) => {
  await page.goto('/outils/nutrition');
  const envois: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') envois.push(r.url());
  });
  const premier = page.getByRole('group', { name: 'Aliment ou boisson 1', exact: true });
  await premier.getByLabel('Quantité prise (g)').fill('40');
  await premier.getByLabel('Glucides (g)').fill('60,5');
  const ligne = (nom: string) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: nom }) });
  await expect(ligne('Glucides')).toContainText(/24,2\sg/);
  await expect(ligne('Sodium')).toContainText('Données insuffisantes');

  await page.getByRole('button', { name: 'Ajouter un aliment' }).click();
  const second = page.getByRole('group', { name: 'Aliment ou boisson 2', exact: true });
  await second.getByLabel('Quantité prise (g)').fill('10');
  await expect(ligne('Glucides')).toContainText('Sous-total connu seulement (aliments renseignés : 1 sur 2)');
  await second.getByLabel('Glucides (g)').fill('beaucoup');
  await expect(page.getByText('Corrigez les champs signalés pour voir les sommes.')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await verifierAccessibilite(page);
  await page.getByRole('button', { name: 'Retirer Aliment ou boisson 2' }).click();
  await expect(ligne('Glucides')).toContainText('Somme des valeurs déclarées');
  await verifierAccessibilite(page);
  expect(envois).toEqual([]);

  await page.reload();
  await expect(premier.getByLabel('Glucides (g)')).toHaveValue('');
  await page.goto('/en/outils/nutrition');
  await expect(page.getByText('This page gives no target, no limit and no advice.')).toBeVisible();
});
