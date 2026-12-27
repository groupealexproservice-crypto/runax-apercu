import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { refuserTemoins } from './controles';
import { attendreCourriel, lienDe } from './courriels';
import { PORT_LANGUES_E2E } from './serveurs';

const panel = (page: Page) => page.getByTestId('race-apercu-essai');
const pseudoFictif = () => 'test-race-' + randomBytes(6).toString('hex');
const postgres = () => process.env.RUNAX_STOCKAGE?.trim() === 'postgres';

async function ouvrir(browser: Browser, info: TestInfo, en: boolean) {
  const contexte = await browser.newContext({
    ...(info.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome']),
    locale: en ? 'en-CA' : 'fr-CA',
    baseURL: en ? `http://localhost:${PORT_LANGUES_E2E}` : 'http://localhost:3100',
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  return contexte.newPage();
}
async function inscrire(page: Page, pseudo: string, en: boolean) {
  const prefixe = en ? '/en' : '';
  await page.goto(prefixe + '/compte/inscription');
  await refuserTemoins(page, en ? 'Reject all' : undefined);
  await page.getByLabel(en ? 'Public username' : 'Pseudo public').fill(pseudo);
  await page.getByLabel(en ? 'Email' : 'Courriel').fill(pseudo + '@example.test');
  await page.getByLabel(en ? 'Password' : 'Mot de passe').fill(randomBytes(12).toString('base64url'));
  await page.getByLabel(en ? 'Country or region of residence' : 'Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel(en ? 'Date of birth' : 'Date de naissance').fill('1990-05-20');
  await page.getByLabel(en ? /I have read the privacy policy/ : /politique de confidentialité/).check();
  await page.getByRole('button', { name: en ? 'Create my account' : 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}
async function confirmer(page: Page, pseudo: string, en: boolean) {
  const message = await attendreCourriel(pseudo + '@example.test', '/compte/verifier#jeton=');
  await page.goto((en ? '/en' : '') + lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: en ? 'Confirm my address' : 'Confirmer mon adresse' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: en ? 'Address confirmed' : 'Adresse confirmée' }),
  ).toBeVisible();
}
for (const en of [false, true]) {
  const prefixe = en ? '/en' : '';
  const langue = en ? 'EN' : 'FR';
  const chemin = prefixe + '/mon-espace/plans';
  test(`RACE ${langue} : anonymes et compte non confirmé sans aperçu`, async ({ browser }, info) => {
    info.setTimeout(90_000);
    const page = await ouvrir(browser, info, en);
    try {
      await page.goto(chemin);
      await expect(page).toHaveURL(/\/compte\/connexion/);
      await expect(panel(page)).toHaveCount(0);
      await inscrire(page, pseudoFictif(), en);
      await page.goto(chemin);
      await expect(panel(page)).toHaveCount(0);
    } finally {
      await page.context().close();
    }
  });
  test(`RACE ${langue} : deux comptes fictifs confirmés, exactitude et état local`, async ({ browser }, info) => {
    test.skip(
      en && !postgres(),
      'Harnais JSON anglais sans traitement SMTP ; confirmation EN vérifiée par le parcours PostgreSQL existant.',
    );
    info.setTimeout(180_000);
    const a = await ouvrir(browser, info, en);
    const b = await ouvrir(browser, info, en);
    try {
      const pseudoA = pseudoFictif();
      const pseudoB = pseudoFictif();
      await inscrire(a, pseudoA, en);
      await confirmer(a, pseudoA, en);
      await inscrire(b, pseudoB, en);
      await confirmer(b, pseudoB, en);
      await a.goto(chemin);
      await b.goto(chemin);
      const x = panel(a);
      const y = panel(b);
      const duree = x.getByLabel(en ? /Declared goal duration/ : /Durée objectif déclarée/);
      const calculer = x.getByRole('button', { name: en ? 'Calculate splits' : 'Calculer les passages' });
      await expect(x).toBeVisible();
      await expect(y).toBeVisible();
      await expect(duree).toHaveValue('');
      await expect(x.getByRole('table')).toHaveCount(0);
      const envois: string[] = [];
      a.on('request', (req) => {
        if (req.method() !== 'GET' || new URL(req.url()).pathname.startsWith('/api/')) envois.push(req.method());
      });
      await duree.fill('40:00');
      await x.getByLabel(en ? /Segment length/ : /Taille du segment/).fill('2500');
      await x.getByLabel(en ? 'Chosen distribution' : 'Répartition choisie').selectOption('progressif');
      await calculer.click();
      await expect(x.getByRole('alert')).toBeVisible();
      await expect(x.getByRole('table')).toHaveCount(0);
      await x.getByLabel(en ? /Chosen variation/ : /Variation choisie/).fill('+10');
      await calculer.focus();
      await a.keyboard.press('Enter');
      const lignes = x.locator('tbody tr');
      await expect(lignes).toHaveCount(4);
      const format = new Intl.NumberFormat(en ? 'en-CA' : 'fr-CA', { maximumFractionDigits: 1 });
      for (const [rang, s] of [645, 615, 585, 555].entries()) {
        await expect(lignes.nth(rang).getByRole('cell').nth(2)).toHaveText(format.format(s));
      }
      await expect(lignes.last().getByRole('cell').nth(3)).toHaveText(format.format(2400));
      await expect(y.getByRole('table')).toHaveCount(0);
      await expect(y.getByLabel(en ? /Declared goal duration/ : /Durée objectif déclarée/)).toHaveValue('');
      await duree.fill('0');
      await expect(x.getByRole('table')).toHaveCount(0);
      await calculer.click();
      await expect(x.getByRole('alert')).toBeVisible();
      await expect(x.getByRole('table')).toHaveCount(0);
      await x.getByLabel(en ? 'Chosen distance' : 'Distance choisie').selectOption('semi');
      await x.getByLabel(en ? 'Chosen distribution' : 'Répartition choisie').selectOption('regulier');
      await x.getByLabel(en ? /Segment length/ : /Taille du segment/).fill('1000');
      await duree.fill('1:30:00');
      await calculer.click();
      await expect(lignes).toHaveCount(22);
      await expect(lignes.last().getByRole('cell').nth(0)).toHaveText(format.format(97.5));
      await expect(lignes.last().getByRole('cell').nth(1)).toHaveText(format.format(21097.5));
      await expect(lignes.last().getByRole('cell').nth(3)).toHaveText(format.format(5400));
      expect(envois).toEqual([]);
      await a.setViewportSize({ width: 320, height: 720 });
      expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await a.reload();
      await expect(duree).toHaveValue('');
      await expect(x.getByRole('table')).toHaveCount(0);
    } finally {
      await Promise.all([a.context().close(), b.context().close()]);
    }
  });
}
