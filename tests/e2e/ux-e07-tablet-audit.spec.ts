import { randomBytes, randomInt } from 'node:crypto';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirPlus } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const SERVEUR_BILINGUE = `http://localhost:${PORT_LANGUES_E2E}`;
const PORTRAIT = { width: 768, height: 1024 };
const PAYSAGE = { width: 1024, height: 768 };

// Utiliser les deux projets existants comme deux partitions, pas leurs profils de téléphone/ordinateur.
// Les deux contextes explicites émulent une tablette tactile Chromium et diffèrent seulement par leur viewport.
function taillePour(info: TestInfo) {
  if (info.project.name === 'mobile') return PORTRAIT;
  if (info.project.name === 'chromium') return PAYSAGE;
  throw new Error('Projet Playwright non prévu dans la partition tablette.');
}

async function mesurer(page: Page, taille: typeof PORTRAIT, adresse: string) {
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const mesures = await page.evaluate(() => ({
    largeur: window.innerWidth,
    hauteur: window.innerHeight,
    largeurDocument: document.documentElement.scrollWidth,
  }));
  expect(mesures.largeur, adresse + ' largeur CSS').toBe(taille.width);
  expect(mesures.hauteur, adresse + ' hauteur CSS').toBe(taille.height);
  expect(mesures.largeurDocument, adresse + ' défilement horizontal global').toBeLessThanOrEqual(taille.width + 1);
  // Ce contrôle existant inclut la lecture des boîtes de texte/bouton, chevauchements, masquage par un parent,
  // espacement, axe WCAG 2.2 AA, contrastes des deux thèmes et préférence de mouvement réduit.
  // La tolérance d'un px du contrôle global ne relâche pas les vérifications de géométrie du harnais partagé.
  await verifierAccessibilite(page);
}

async function naviguerEntete(page: Page, adresse: string, en: boolean) {
  const boutonMenu = page.getByRole('button', { name: en ? 'Open the menu' : 'Ouvrir le menu' });
  if (await boutonMenu.isVisible()) {
    await boutonMenu.click();
    const dialogue = page.getByRole('dialog');
    await expect(dialogue).toBeVisible();
    await dialogue.locator(`a[href="${adresse}"]`).click();
    await expect(dialogue).not.toBeVisible();
  } else {
    await page.locator(`header a[href="${adresse}"]:visible`).click();
  }
  await expect(page).toHaveURL(new RegExp(adresse + '$'));
}

async function inscrire(page: Page, en: boolean) {
  const pseudo = `test-tab-${randomBytes(6).toString('hex')}`;
  await page.getByLabel(en ? 'Public username' : 'Pseudo public').fill(pseudo);
  await page.getByLabel(en ? 'Email' : 'Courriel').fill(pseudo + '@example.test');
  await page.getByLabel(en ? 'Password' : 'Mot de passe').fill(randomBytes(16).toString('base64url'));
  await page.getByLabel(en ? 'Country or region of residence' : 'Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel(en ? 'Date of birth' : 'Date de naissance').fill('1990-05-20');
  await page.getByLabel(en ? /I have read the privacy policy/ : /politique de confidentialité/).check();
  await page.getByRole('button', { name: en ? 'Create my account' : 'Créer mon compte' }).click();
  await expect(page).toHaveURL(en ? /\/en\/mon-espace$/ : /\/mon-espace$/);
}

for (const en of [false, true]) {
  const prefixe = en ? '/en' : '';
  const langue = en ? 'EN' : 'FR';
  test(`UX-E07 tablette ${langue} — accueil, navigation, inscription, outils et espace membre`, async ({
    browser,
  }, info) => {
    info.setTimeout(180_000);
    const taille = taillePour(info);
    const contexte = await browser.newContext({
      baseURL: SERVEUR_BILINGUE,
      viewport: taille,
      screen: taille,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      locale: en ? 'en-CA' : 'fr-CA',
      extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
    });
    const page = await contexte.newPage();
    try {
      await test.step(`Accueil et clavier ${taille.width}×${taille.height}`, async () => {
        const accueil = en ? '/en' : '/';
        expect((await page.goto(accueil))?.status()).toBe(200);
        await refuserTemoins(page, en ? 'Reject all' : 'Tout refuser');
        await expect(page.locator('html')).toHaveAttribute('lang', en ? 'en-CA' : 'fr-CA');
        await mesurer(page, taille, accueil);
        // Un rechargement remet la navigation au début ; pas de focus programmatique ni d'action simulée par JS.
        await page.reload();
        const eviter = page.getByRole('link', { name: en ? 'Skip to content' : 'Aller au contenu' });
        await allerAuClavier(page, eviter);
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#contenu$/);
        const bouton = page.getByRole('button', { name: en ? 'Open the menu' : 'Ouvrir le menu' });
        if (await bouton.isVisible()) {
          await page.reload();
          await allerAuClavier(page, bouton);
          await page.keyboard.press('Enter');
          await expect(page.getByRole('dialog')).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(page.getByRole('dialog')).not.toBeVisible();
          await expect(bouton).toBeFocused();
        }
      });
      await test.step('Navigation réelle vers Espaces et Apprendre, contenu traduit', async () => {
        await naviguerEntete(page, prefixe + '/espaces', en);
        await mesurer(page, taille, prefixe + '/espaces');
        await naviguerEntete(page, prefixe + '/apprendre', en);
        await mesurer(page, taille, prefixe + '/apprendre');
      });
      await test.step('Outil : valeur réelle calculée et tableau lisible', async () => {
        await naviguerEntete(page, prefixe + '/outils', en);
        const allure = page.locator(`main a[href="${prefixe}/outils/allure"]:visible`).first();
        await expect(allure).toBeVisible();
        await allure.click();
        await expect(page).toHaveURL(/\/outils\/allure$/);
        await page.getByLabel(en ? 'Time achieved' : 'Temps réalisé').fill('25:00');
        await expect(page.locator('.outil__resultat').first()).toHaveText('5:00 /km');
        await expect(page.getByRole('table')).toContainText(en ? 'Half marathon' : 'Semi-marathon');
        await mesurer(page, taille, prefixe + '/outils/allure');
      });
      await test.step('Refus anonyme et inscription fictive dans la langue de la page', async () => {
        await page.goto(prefixe + '/mon-espace');
        await expect(page).toHaveURL(/\/compte\/connexion/);
        const chemin = prefixe + '/compte/inscription';
        expect((await page.goto(chemin))?.status()).toBe(200);
        await mesurer(page, taille, chemin);
        await inscrire(page, en);
        await mesurer(page, taille, prefixe + '/mon-espace');
      });
      await test.step('Onglets privés et contenu Intelligence (aucune donnée réelle)', async () => {
        const performance = page.locator(`nav.menu-espace a[href="${prefixe}/mon-espace/performance"]:visible`);
        await page.reload();
        await allerAuClavier(page, performance);
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/mon-espace\/performance$/);
        await expect(performance).toHaveAttribute('aria-current', 'page');
        await mesurer(page, taille, prefixe + '/mon-espace/performance');
        // En portrait, cette page est dans le volet « Plus » ; en paysage, dans la colonne de gauche.
        const intelligence = (await ouvrirPlus(page)).locator(`a[href="${prefixe}/mon-espace/intelligence"]`);
        await expect(intelligence).toHaveCount(1);
        await intelligence.click();
        await expect(page).toHaveURL(/\/mon-espace\/intelligence$/);
        await expect(page.locator('html')).toHaveAttribute('lang', en ? 'en-CA' : 'fr-CA');
        await mesurer(page, taille, prefixe + '/mon-espace/intelligence');
      });
    } finally {
      await contexte.close();
    }
  });
}
