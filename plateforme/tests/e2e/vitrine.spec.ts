import { expect, test, type Page } from '@playwright/test';

/** Bloc JSON-LD d'un type donné (une page peut en porter plusieurs, dont le fil d'Ariane). */
async function donneesStructurees(page: Page, type: string): Promise<string | null> {
  const blocs = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocs.find((b) => (JSON.parse(b) as { '@type'?: string })['@type'] === type) ?? null;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: new Date().toISOString(),
        mesure: false,
        preferences: false,
      }),
    );
  });
});

test('accueil : héros plein écran, signature et deux actions au plus', async ({ page }) => {
  await page.goto('/fr');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveText('Train smarter. Run stronger. Go further.');
  const heros = page.locator('.heros');
  const boite = await heros.boundingBox();
  const vue = page.viewportSize();
  expect(boite && vue && boite.height >= vue.height * 0.8).toBe(true);
  await expect(heros.locator('.heros__contenu .bouton')).toHaveCount(2);
  // Pas de vidéo branchée : l'étiquette honnête est affichée.
  await expect(heros.getByText('Vidéo BENEX ATHLETIC à produire')).toBeVisible();
});

test('abonnement : une offre, HT et TTC, paiement désactivé', async ({ page }) => {
  await page.goto('/fr/abonnement');
  const main = page.locator('main');
  await expect(main).toContainText(/35\s\$/);
  await expect(main).toContainText('CA HT par mois');
  await expect(main).toContainText(/40,24\s\$/);
  await expect(main).toContainText(/1,75\s\$/);
  await expect(main).toContainText(/3,49\s\$/);
  const bouton = page.locator('#bouton-abonnement');
  await expect(bouton).toHaveText('Bientôt disponible');
  await expect(bouton).toBeDisabled();
});

test('course gratuite : lieu, jour et heure à confirmer, consentement décoché', async ({
  page,
}) => {
  await page.goto('/fr/course-gratuite');
  await expect(page.locator('.case').getByText('À confirmer')).toHaveCount(3);
  await expect(page.locator('#consentement-course')).not.toBeChecked();
});

test('athlète et coach : palmarès exact et photo à fournir', async ({ page }) => {
  await page.goto('/fr/athlete-et-coach');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alexandre Ben Amor');
  await expect(page.locator('section[aria-labelledby="palmares"]')).toContainText(
    '5 fois champion de France',
  );
  await expect(page.getByText('Photo à fournir')).toBeVisible();
  const ld = await donneesStructurees(page, 'Person');
  const personne = JSON.parse(ld ?? '{}') as { '@type': string; name: string; jobTitle: string };
  expect(personne['@type']).toBe('Person');
  expect(personne.jobTitle).toBe('Athlète et coach');
});

test('programmes : exemples étiquetés et à valider par un entraîneur', async ({ page }) => {
  for (const d of ['piste', 'route', 'trail']) {
    await page.goto(`/fr/programmes/${d}`);
    await expect(page.getByText('Exemple').first()).toBeVisible();
    await expect(page.getByText(/Plan à valider par un entraîneur/).first()).toBeVisible();
  }
});

test('FAQ : données FAQPage et questions dépliables au clavier', async ({ page }) => {
  await page.goto('/fr/faq');
  const ld = await donneesStructurees(page, 'FAQPage');
  const donnees = JSON.parse(ld ?? '{}') as { '@type': string; mainEntity: unknown[] };
  expect(donnees['@type']).toBe('FAQPage');
  expect(donnees.mainEntity.length).toBeGreaterThan(10);
  const premiere = page.locator('.question summary').first();
  await premiere.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.question').first()).toHaveAttribute('open', '');
});
