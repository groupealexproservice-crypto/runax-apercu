import { expect, test, type Page } from '@playwright/test';

/** Pages clés du rapport final (brief, section 14). */
const dossier = 'captures';

async function capturer(page: Page, nom: string, projet: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${dossier}/${projet}/${nom}.jpg`, type: 'jpeg', quality: 72 });
}

const consentir = async (page: Page) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: '2027-01-01T00:00:00.000Z',
        mesure: false,
        preferences: false,
      }),
    );
  });
};

const simples: [string, string][] = [
  ['01-accueil', '/fr'],
  ['02-methode', '/fr/methode'],
  ['03-programme-piste', '/fr/programmes/piste'],
  ['04-questionnaire', '/fr/plan'],
  ['06-minuteur', '/fr/outils/minuteur'],
  ['07-calculateur', '/fr/outils/allures'],
  ['10-videotheque', '/fr/cours'],
  ['11-cours', '/fr/cours/preparer-son-premier-10-km'],
  ['12-lecon-lecteur', '/fr/cours/bien-utiliser-la-videotheque/le-lecteur'],
  ['13-abonnement', '/fr/abonnement'],
  ['14-course-gratuite', '/fr/course-gratuite'],
  ['15-athlete-et-coach', '/fr/athlete-et-coach'],
  ['16-faq', '/fr/faq'],
  ['17-confidentialite', '/fr/legal/confidentialite'],
];

for (const [nom, chemin] of simples) {
  test(nom, async ({ page }, info) => {
    await consentir(page);
    await page.goto(chemin);
    await capturer(page, nom, info.project.name);
  });
}

test('18-bandeau-temoins', async ({ page }, info) => {
  await page.goto('/fr');
  await expect(page.locator('[data-bandeau-temoins]')).toBeVisible();
  await capturer(page, '18-bandeau-temoins', info.project.name);
});

test('08-import-gpx', async ({ page }, info) => {
  await consentir(page);
  await page.goto('/fr/outils/import');
  await page.getByRole('button', { name: 'Exemple GPX' }).click();
  await expect(page.locator('.etiquette-exemple').first()).toBeVisible();
  await capturer(page, '08-import-gpx', info.project.name);
});

test('05-calendrier et 09-tableau-de-bord', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2027-01-04T08:00:00'));
  await consentir(page);
  await page.goto('/fr/plan');
  for (let i = 1; i < 9; i++) await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('radio', { name: /lundi 4 janvier/ }).check();
  await page.getByRole('button', { name: 'Générer mon plan' }).click();
  await page.waitForURL('**/fr/plan/calendrier');
  await expect(page.getByRole('heading', { name: /Semaine 1 sur/ })).toBeVisible();
  await capturer(page, '05-calendrier', info.project.name);
  await page.goto('/fr/progression');
  await capturer(page, '09-tableau-de-bord', info.project.name);
});
