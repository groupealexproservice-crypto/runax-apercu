import { expect, test } from '@playwright/test';
import { verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';

test('la nutrition et le réseau de professionnels ne promettent rien : information générale, aucune fiche inventée', async ({
  page,
}) => {
  await page.goto('/sante/nutrition');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nutrition sportive');
  await expect(page.getByText('Ce n’est pas un plan personnalisé.')).toBeVisible();
  await expect(page.getByText('aucun produit n’est recommandé ici')).toBeVisible();
  await expect(page.getByRole('main').getByRole('note')).toBeVisible();
  await page.goto('/reseau-professionnels');
  await expect(page.getByText(/^Aucun professionnel n’est référencé aujourd’hui\./)).toBeVisible();
});

test('un membre crée un club ; le classement reste vide sans sortie partagée', async ({ browser }, testInfo) => {
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'club');
  const club = `Club de ${pseudo}`;
  try {
    // Sans adresse confirmée, la création est refusée, avec un message (#140).
    await page.goto('/communaute/clubs');
    await page.locator('input[name="nom"]').fill(club);
    await page.getByRole('button', { name: 'Créer le club' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Confirmez votre adresse courriel' })).toBeVisible();
    await confirmerAdresseMembre(page, pseudo);
    await page.goto('/communaute/clubs');
    await page.locator('input[name="nom"]').fill(club);
    await page.getByRole('button', { name: 'Créer le club' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(club);
    await expect(page.getByText('Aucune sortie partagée par les membres sur cette période.')).toBeVisible();
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
