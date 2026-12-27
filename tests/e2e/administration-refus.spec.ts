import { expect, test, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { confirmerAdresseMembre, ouvrirMembre, pseudoDeTest, remplirInscription } from './membres';
import { refuserTemoins } from './controles';

/**
 * Le refus d’administration doit rester un 404 lisible sur localhost et sur 127.0.0.1.
 * La session est recopiée vers 127.0.0.1 : le cookie n’a pas d’attribut Domain, donc il ne suit pas tout seul.
 */

const ROUTES = ['/administration', '/administration/valorisation'] as const;
const CONTENU_ADMIN = ['Pilotage', 'Valorisation interne', '213 750', 'Coût de remplacement estimé'] as const;

function origines(baseURL: string): { nom: string; origine: string }[] {
  const url = new URL(baseURL);
  const port = url.port || '80';
  return [
    { nom: 'localhost', origine: `http://localhost:${port}` },
    { nom: '127.0.0.1', origine: `http://127.0.0.1:${port}` },
  ];
}

async function recopierSession(contexte: BrowserContext, origine: string): Promise<void> {
  const cookies = await contexte.cookies();
  await contexte.addCookies(
    cookies.map((cookie) => ({
      name: cookie.name,
      value: cookie.value,
      url: `${origine}/`,
      httpOnly: cookie.httpOnly,
      secure: cookie.secure,
      sameSite: cookie.sameSite,
    })),
  );
}

function surveillerOrigine(page: Page): string[] {
  const erreurs: string[] = [];
  const noter = (texte: string) => {
    if (/cross-origin|allowedDevOrigins|Blocked cross-origin|Unauthorized/i.test(texte)) erreurs.push(texte);
  };
  page.on('console', (message) => {
    if (message.type() === 'error') noter(message.text());
  });
  page.on('pageerror', (erreur) => noter(erreur.message));
  page.on('response', (reponse) => {
    if (reponse.url().includes('/_next/') && reponse.status() === 403) {
      noter(`403 ${reponse.url()}`);
    }
  });
  return erreurs;
}

async function ouvrirAdmin(browser: Parameters<typeof ouvrirMembre>[0], testInfo: TestInfo) {
  const contexte = await browser.newContext({
    ...testInfo.project.use,
    locale: 'fr-CA',
  });
  const page = await contexte.newPage();
  const pseudo = pseudoDeTest('refus-eq');
  const courriel = `admin-refus-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await remplirInscription(page, pseudo, courriel);
  await expect(page).toHaveURL(/\/mon-espace$/);
  await confirmerAdresseMembre(page, pseudo, courriel);
  return { contexte, page };
}

test('un membre ordinaire voit la page introuvable sur localhost et 127.0.0.1', async ({ browser }, testInfo) => {
  const membre = await ouvrirMembre(browser, testInfo, 'refus-m');
  const baseURL = testInfo.project.use.baseURL;
  if (!baseURL) throw new Error('baseURL manquante');
  try {
    for (const { origine } of origines(baseURL)) {
      await recopierSession(membre.contexte, origine);
      for (const chemin of ROUTES) {
        const erreurs = surveillerOrigine(membre.page);
        const reponse = await membre.page.goto(`${origine}${chemin}`);
        expect(reponse?.status(), `${origine}${chemin}`).toBe(404);
        const titre = membre.page.getByRole('heading', { level: 1 });
        await expect(titre).toBeVisible();
        await expect(titre).toHaveText('Page introuvable');
        const texte = (await membre.page.locator('body').innerText()).trim();
        expect(texte.length, `${origine}${chemin} ne doit pas rester blanche`).toBeGreaterThan(40);
        for (const interdit of CONTENU_ADMIN) {
          await expect(membre.page.getByText(interdit, { exact: false })).toHaveCount(0);
        }
        expect(erreurs, `${origine}${chemin}`).toEqual([]);
      }
    }
  } finally {
    await membre.contexte.close();
  }
});

test('un administrateur autorisé garde l’accès sur localhost et 127.0.0.1', async ({ browser }, testInfo) => {
  const admin = await ouvrirAdmin(browser, testInfo);
  const baseURL = testInfo.project.use.baseURL;
  if (!baseURL) throw new Error('baseURL manquante');
  try {
    for (const { origine } of origines(baseURL)) {
      await recopierSession(admin.contexte, origine);
      for (const chemin of ROUTES) {
        const erreurs = surveillerOrigine(admin.page);
        const reponse = await admin.page.goto(`${origine}${chemin}`);
        expect(reponse?.status(), `${origine}${chemin}`).toBe(200);
        if (chemin === '/administration') {
          await expect(admin.page.getByRole('heading', { level: 1 })).toHaveText('Pilotage');
        } else {
          await expect(admin.page.getByRole('heading', { level: 1 })).toHaveText('Valorisation interne');
          await expect(admin.page.getByText('Ce n’est pas une valorisation acquise.')).toBeVisible();
        }
        expect(erreurs, `${origine}${chemin}`).toEqual([]);
      }
    }
  } finally {
    await admin.contexte.close();
  }
});
