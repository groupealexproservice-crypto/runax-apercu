import { expect, test, type Page } from '@playwright/test';
import { localePath, type Locale } from '../../lib/i18n/locales';
import { textesAccueil } from '../../lib/i18n/textes/accueil';
import { textesEspace } from '../../lib/i18n/textes/espace';
import { ESPACES_MEMBRE } from '../../lib/navigation-membre';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Ce qu'une personne voit d'abord en ouvrant le site : l'accueil, puis l'inscription et la connexion. Une règle par essai,
 * dans les deux langues, sur l'ordinateur et sur le téléphone.
 */
const SITE = `http://localhost:${PORT_LANGUES_E2E}`;
const LANGUES: readonly Locale[] = ['fr', 'en'];
const REFUSER: Record<Locale, string> = { fr: 'Tout refuser', en: 'Reject all' };

/** Écrans courants : ce qui compte doit s'y voir sans défiler. */
const ECRANS = {
  ordinateur: [{ width: 1280, height: 720 }],
  telephone: [
    { width: 390, height: 844 },
    { width: 320, height: 640 },
  ],
};
const ecransDe = (projet: string) => (projet === 'mobile' ? ECRANS.telephone : ECRANS.ordinateur);

const actionsPrincipales = (page: Page) => page.locator('main .btn--primary');
const adressesDe = (page: Page, selecteur: string) =>
  page.locator(selecteur).evaluateAll((liens) => liens.map((lien) => lien.getAttribute('href')));

test.use({ baseURL: SITE });

for (const langue of LANGUES) {
  const t = textesAccueil[langue];
  const accueil = localePath(langue, '/');

  test.describe(`accueil (${langue})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(accueil);
      await refuserTemoins(page, REFUSER[langue]);
    });

    test('une seule action principale, créer son compte, se voit sans défiler', async ({ page }, testInfo) => {
      const inscription = localePath(langue, '/compte/inscription');
      const adresses = await adressesDe(page, '.btn--primary[href]');
      expect(adresses.length).toBeGreaterThan(1);
      expect(new Set(adresses)).toEqual(new Set([inscription]));
      for (const ecran of ecransDe(testInfo.project.name)) {
        await page.setViewportSize(ecran);
        await expect(actionsPrincipales(page).first()).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
      }
    });

    test('les cinq espaces portent les noms du menu, et leurs aperçus sont des images', async ({ page }) => {
      const noms = page.locator('.cinq-espaces > li > h3');
      await expect(noms).toHaveText(ESPACES_MEMBRE.map(({ cle }) => textesEspace[langue].menu[cle]));
      // Rien ne s'y active : ni lien, ni bouton, ni arrêt au clavier.
      const apercus = page.locator('.ecran');
      await expect(apercus).toHaveCount(ESPACES_MEMBRE.length + 1);
      expect(await apercus.evaluateAll((ecrans) => ecrans.every((ecran) => (ecran as HTMLElement).inert))).toBe(true);
      await expect(apercus.locator('a, button, input, [tabindex]')).toHaveCount(0);
      // Et la page dit que leurs données sont fictives, en haut comme dans la section.
      await expect(page.locator('.telephone figcaption')).toHaveText(t.espaces.exemple);
      await expect(page.getByText(t.espaces.lead)).toBeVisible();
    });

    test('ce qui n’est pas ouvert est écrit : paiement, montres, relectures', async ({ page }) => {
      const etat = page.getByRole('region', { name: t.etat.titre });
      for (const texte of [t.etat.fermes.paiement, t.etat.fermes.montres, t.etat.fermes.relectures]) {
        await expect(etat.getByText(texte)).toBeVisible();
      }
    });

    test('se lit et s’utilise dans les deux thèmes, jusqu’à 320 px', async ({ page }) => {
      await verifierAccessibilite(page);
    });
  });

  for (const chemin of ['/compte/inscription', '/compte/connexion']) {
    test(`${localePath(langue, chemin)} : le formulaire commence dès le premier écran, sans rien par-dessus`, async ({
      page,
    }, testInfo) => {
      await page.goto(localePath(langue, chemin));
      await refuserTemoins(page, REFUSER[langue]);
      const champ = page.locator('main form input:not([type="hidden"]):visible').first();
      const titre = page.getByRole('heading', { level: 1 });
      const assistant = page.getByRole('button', { name: 'Assistant', exact: true });
      for (const ecran of ecransDe(testInfo.project.name)) {
        await page.setViewportSize(ecran);
        await expect(champ).toBeInViewport({ ratio: 1 });
        const [gaucheChamp, gaucheTitre] = [(await champ.boundingBox())!.x, (await titre.boundingBox())!.x];
        expect(Math.abs(gaucheChamp - gaucheTitre)).toBeLessThanOrEqual(1);
        // Sur un téléphone, l'assistant se réduit à son dessin : écrit en entier, il couvrait le champ du mot de passe.
        if (testInfo.project.name === 'mobile') {
          expect((await assistant.boundingBox())!.width).toBeLessThanOrEqual(56);
        }
      }
    });
  }
}

test('un membre y retrouve son espace, et plus aucune inscription', async ({ browser }, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'accueil', { baseURL: SITE });
  try {
    await page.goto('/');
    expect(new Set(await adressesDe(page, '.btn--primary[href]'))).toEqual(new Set(['/mon-espace']));
    await expect(page.locator('main, header').locator('a[href="/compte/inscription"]')).toHaveCount(0);
    await actionsPrincipales(page).first().click();
    await expect(page).toHaveURL(/\/mon-espace$/);
  } finally {
    await contexte.close();
  }
});
