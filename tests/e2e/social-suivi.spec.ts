import { expect, test } from '@playwright/test';

test('la nutrition et le réseau restent honnêtes', async ({ page }) => {
  await page.goto('/sante/nutrition');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nutrition sportive');
  await expect(page.getByText(/pas un avis médical/)).toBeVisible();
  await page.goto('/reseau-professionnels');
  await expect(page.getByText(/Aucun professionnel n’est référencé/)).toBeVisible();
});

test('un membre crée un club et le classement reste vide sans sortie partagée', async ({ page }) => {
  const suffixe = Date.now().toString(36);
  await page.goto('/compte/inscription');
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await page.getByLabel('Pseudo public').fill(`club-${suffixe}`);
  await page.getByLabel('Courriel').fill(`club-${suffixe}@example.test`);
  await page.getByLabel('Mot de passe').fill('Phrase-de-test-longue-42');
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
  await page.goto('/communaute/clubs');
  await page.locator('input[name="nom"]').fill(`Club ${suffixe}`);
  await page.getByRole('button', { name: 'Créer le club' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Club ${suffixe}`);
  await expect(page.getByText('Aucune sortie partagée par les membres')).toBeVisible();
});
