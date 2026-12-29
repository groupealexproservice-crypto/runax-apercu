import { expect, test, type Page } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Page des organisations (docs/organisations.md) : lisible sans compte, elle dit que l'espace n'est pas ouvert, ne recueille
 * rien, et mène à ce qui existe déjà. Rien d'autre sur le site n'y conduit.
 */
async function neRecueilleRien(page: Page): Promise<void> {
  await expect(page.locator('main').locator('form, button, input, textarea, select, .btn')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
}

test('sans compte, la page dit que l’espace n’est pas ouvert et mène à ce qui existe', async ({ page }) => {
  const reponse = await page.goto('/organisations');
  expect(reponse?.status()).toBe(200);
  await refuserTemoins(page);
  const contenu = page.locator('main');
  await expect(page.getByRole('heading', { level: 1, name: 'Organisations' })).toBeVisible();
  await expect(contenu).toContainText('Cet espace n’est pas ouvert.');
  await expect(contenu).toContainText('cette page ne recueille rien');
  await expect(page.getByRole('heading', { name: 'Ce qu’une organisation ne verra jamais' })).toBeVisible();
  await expect(contenu).toContainText(
    'Votre journal, vos données de santé, vos messages et votre suivi avec un coach.',
  );
  await neRecueilleRien(page);
  await verifierAccessibilite(page);

  const club = contenu.getByRole('link', { name: 'Former un club' });
  await allerAuClavier(page, club);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/clubs$/);
  for (const adresse of ['/challenges', '/partenaires']) {
    expect((await page.request.get(adresse)).status(), adresse).toBe(200);
  }
});

test('aucun menu, aucun plan du site ne mène à un espace fermé', async ({ page }) => {
  for (const adresse of ['/', '/espaces', '/plan-du-site']) {
    await page.goto(adresse);
    await expect(page.locator('a[href$="/organisations"]'), adresse).toHaveCount(0);
  }
  expect(await (await page.request.get('/sitemap.xml')).text()).not.toContain('/organisations');
});

test('en anglais, la page dit la même chose', async ({ page }) => {
  await page.goto(`http://localhost:${PORT_LANGUES_E2E}/en/organisations`);
  await refuserTemoins(page, 'Reject all');
  const contenu = page.locator('main');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
  await expect(contenu).toContainText('This space is not open.');
  await expect(page.getByRole('heading', { name: 'What an organisation will never see' })).toBeVisible();
  await neRecueilleRien(page);
  await verifierAccessibilite(page);
  await contenu.getByRole('link', { name: 'Support a challenge' }).click();
  await expect(page).toHaveURL(/\/en\/partenaires$/);
});

test('fermé, les écrans de l’espace répondent 404 dans chaque langue, avec ou sans compte', async ({
  browser,
}, testInfo) => {
  const FICHE = '/organisations/0b6f4c1e-1f5a-4a51-9d0f-3f0c2f6d7e8a';
  const bilingue = `http://localhost:${PORT_LANGUES_E2E}`;
  const membre = await ouvrirMembre(browser, testInfo, 'org-ferme');
  try {
    const visiteur = await browser.newPage();
    for (const page of [visiteur, membre.page]) {
      for (const adresse of [FICHE, '/administration/organisations']) {
        const reponse = await page.request.get(`http://localhost:3100${adresse}`, { maxRedirects: 0 });
        expect(reponse.status(), adresse).toBe(404);
      }
    }
    for (const adresse of [FICHE, `/en${FICHE}`, '/administration/organisations']) {
      const reponse = await visiteur.request.get(`${bilingue}${adresse}`, { maxRedirects: 0 });
      expect(reponse.status(), adresse).toBe(404);
    }
    await visiteur.close();

    // Une personne connectée ne voit l'espace nulle part : ni dans son menu, ni parmi ses notifications.
    for (const adresse of ['/mon-espace', '/mon-espace/notifications', '/clubs']) {
      await membre.page.goto(adresse);
      await expect(membre.page.locator('nav.menu-espace')).toBeVisible();
      await expect(membre.page.locator('a[href*="/organisations"]'), adresse).toHaveCount(0);
    }
  } finally {
    await membre.contexte.close();
  }
});
