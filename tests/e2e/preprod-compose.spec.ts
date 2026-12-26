import { expect, test } from '@playwright/test';
import { refuserTemoins } from './controles';
import { remplirInscription, pseudoDeTest } from './membres';

/**
 * Parcours minimaux contre infra/preproduction/compose.yml déjà démarrée.
 * Aucun paiement. Comptes de test seulement.
 */

test('inscription, espace athlète et offre de coaching fermée', async ({ page }) => {
  const pseudo = pseudoDeTest('preprod');
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await remplirInscription(page, pseudo);
  await expect(page).toHaveURL(/\/mon-espace$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.goto('/abonnement');
  await expect(page.getByRole('heading', { name: 'Coaching humain' })).toBeVisible();
  await expect(page.getByText('35,00 $')).toBeVisible();
  await expect(page.getByText('Paiement non activé')).toBeVisible();
  await expect(page.getByText('Le paiement n’est pas encore ouvert.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continuer vers le checkout Shopify' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /paiement sécurisé/i })).toHaveCount(0);

  await page.goto('/compte/connexion');
  await expect(page.getByRole('heading', { name: /connecter/i })).toBeVisible();
});
