import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';

test('le comparateur des quatre offres reste visible et le paiement fermé', async ({ page }) => {
  const courriel = `abo-${Date.now()}@example.test`;
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await page.getByLabel('Pseudo public').fill(`test-abo-${Date.now()}`);
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill('Motdepasse-fictif-1');
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);

  await page.goto('/mon-espace/abonnement');
  await expect(page.getByRole('heading', { level: 1, name: 'Mon abonnement' })).toBeVisible();
  const tableau = page.getByRole('table', { name: 'Comparer les offres' });
  await expect(tableau.getByRole('row', { name: /FREE/ })).toBeVisible();
  await expect(tableau.getByRole('row', { name: /PLUS.*14,99/ })).toBeVisible();
  await expect(tableau.getByRole('row', { name: /PERFORMANCE.*29,99/ })).toBeVisible();
  await expect(tableau.getByRole('row', { name: /HUMAN COACH.*35,00/ })).toBeVisible();
  await expect(
    page.getByText(
      'Le paiement n’est pas encore ouvert. Aucun achat ni abonnement ne peut être déclenché ici, et aucune facture n’est émise.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choisir cette offre' })).toHaveCount(0);
  await expect(page.getByText('Aucune facture enregistrée.')).toBeVisible();
});
