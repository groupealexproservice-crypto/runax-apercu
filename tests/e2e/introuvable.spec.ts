import { expect, test } from '@playwright/test';
import { PORT_LANGUES_E2E } from './serveurs';

/** Une adresse sans page se lit même quand JavaScript ne s'exécute pas : bloqué, trop lent à venir, ou en panne. */
test.use({ javaScriptEnabled: false });

const DEUX_LANGUES = `http://localhost:${PORT_LANGUES_E2E}`;

test('sans JavaScript, une adresse sans page s’explique et ramène à l’accueil, dans les deux langues', async ({
  page,
}) => {
  for (const [adresse, lang, titre, accueil] of [
    ['/cette-page-nexiste-pas', 'fr-CA', 'Page introuvable', /^Retour à l.accueil$/i],
    ['/apprendre/cours/inconnu', 'fr-CA', 'Page introuvable', /^Retour à l.accueil$/i],
    ['/mon-espace/inconnue', 'fr-CA', 'Page introuvable', /^Retour à l.accueil$/i],
    [`${DEUX_LANGUES}/en/no-such-page`, 'en-CA', 'Page not found', /^Back to the home page$/i],
  ] as const) {
    const reponse = await page.goto(adresse);
    expect(reponse?.status(), adresse).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page).toHaveTitle(new RegExp(titre));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
    await expect(page.locator('footer')).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: accueil }).click();
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(titre);
  }
});

test('ce que le proxy ne voit pas répond aussi 404 : une interface ou un fichier qui n’existe pas', async ({
  request,
}) => {
  for (const adresse of ['/api/inconnue', '/apiculture', '/favicon.ico', '/icones/absente.png']) {
    expect((await request.get(adresse)).status(), adresse).toBe(404);
  }
});

test('une page qui n’existe qu’en français le dit sous /en ; sans anglais publié, /en le dit aussi', async ({
  page,
}) => {
  expect((await page.goto(`${DEUX_LANGUES}/en/athlete-et-coach`))?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Read the French version' })).toHaveAttribute(
    'href',
    '/athlete-et-coach',
  );
  await expect(page.getByText('The English pages are not published here yet.')).toHaveCount(0);

  expect((await page.goto('/en'))?.status()).toBe(404);
  await expect(page.getByText('Les pages en anglais ne sont pas encore publiées ici.')).toBeVisible();
  await expect(page.locator('main [lang="en-CA"]')).toHaveText('The English pages are not published here yet.');
});
