import { expect, test } from '@playwright/test';

/** Préproduction : le parcours reste informatif et ne contient aucun lien d'encaissement. */
test('le coaching humain à 35 CAD reste non achetable, même via un accès direct', async ({ page, request }) => {
  await page.goto('/abonnement');
  await expect(page.getByRole('heading', { level: 1, name: 'Coaching humain' })).toBeVisible();
  const prix = page.getByRole('table', { name: 'Détail du prix mensuel' });
  await expect(prix.getByRole('row', { name: /Coaching humain, avant taxes.*35,00/ })).toBeVisible();
  await expect(prix.getByRole('row', { name: /Total par mois, taxes incluses.*40,24/ })).toBeVisible();
  // La fermeture se dit en clair, sans le nom d'une boutique ni l'état interne d'un produit.
  const ferme = page.getByText(
    'Le paiement n’est pas encore ouvert. Aucun achat ni abonnement ne peut être déclenché ici, et aucune facture n’est émise.',
  );
  const boutique = page.getByText(/shopify|checkout|brouillon/i);
  await expect(ferme).toBeVisible();
  await expect(boutique).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer vers le paiement sécurisé' })).toHaveCount(0);
  await expect(page.locator('a[href*="/cart/"], a[href*="checkout.stripe.com"]')).toHaveCount(0);

  // Ni une URL de retour fabriquée, ni un avis Shopify ne constituent une preuve d'abonnement.
  await page.goto('/abonnement?paiement=retour');
  await expect(page.getByText(/cette page seule ne confirme aucun débit/i)).toBeVisible();
  await expect(ferme).toBeVisible();
  await expect(boutique).toHaveCount(0);
  await expect(page.getByText(/Statut actuel : actif/)).toHaveCount(0);
  const retour = await request.post('/api/shopify/webhook', { data: { id: 'test', topic: 'orders/paid' } });
  expect(retour.status()).toBe(404);

  await page.goto('/mon-espace/coaching');
  await expect(page).toHaveURL(/\/compte\/connexion\?suite=/);
});
