import { randomBytes, randomInt } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';

/**
 * Parcours de conformité (C1) : âge minimal selon le pays, accord pour la fréquence cardiaque d'un fichier importé et
 * retrait de cet accord, échéance du choix des témoins. Les comptes sont des comptes de test (pseudos « test-… »,
 * adresses en .test) ; le fichier GPX est fabriqué ici : une trace fictive de onze points.
 */

interface Session {
  contexte: BrowserContext;
  page: Page;
}

/** Adresse distincte par navigateur de test : les limites de tentatives ne se mélangent pas entre comptes. */
function adresseDeTest(): string {
  return `198.51.100.${randomInt(1, 255)}`;
}

async function ouvrir(browser: Browser, testInfo: TestInfo): Promise<Session> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': adresseDeTest() },
  });
  return { contexte, page: await contexte.newPage() };
}

async function verifierAccessibilite(page: Page): Promise<void> {
  await expect(page).toHaveTitle(/RUNAX/);
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(resultat.violations.map((violation) => violation.id)).toEqual([]);
}

/** Remplit le formulaire d'inscription, sans l'envoyer. */
async function remplirInscription(page: Page, pseudo: string, pays: string, naissance: string): Promise<void> {
  await page.goto('/compte/inscription');
  await page.getByRole('button', { name: 'Tout refuser' }).click();
  await page.getByLabel('Pseudo public').fill(pseudo);
  await page.getByLabel('Courriel').fill(`${pseudo}@example.test`);
  await page.getByLabel('Mot de passe').fill(randomBytes(12).toString('base64url'));
  await page.getByLabel('Pays ou région de résidence').selectOption(pays);
  await page.getByLabel('Date de naissance').fill(naissance);
  await page.getByLabel(/politique de confidentialité/).check();
}

/** Date de naissance de quelqu'un qui a eu 14 ans il y a environ six mois, quel que soit le fuseau. */
function naissanceA14AnsEtDemi(): string {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCFullYear(date.getUTCFullYear() - 14);
  date.setUTCMonth(date.getUTCMonth() - 6);
  return date.toISOString().slice(0, 10);
}

/** Trace fictive : onze points, 30 s d'écart, environ 111 m entre deux points ; fréquence de 140 à 160 bpm. */
function gpxFictif(): Buffer {
  const points = Array.from({ length: 11 }, (_, i) => {
    const heure = new Date(Date.UTC(2026, 11, 10, 12, 0, i * 30)).toISOString().replace('.000Z', 'Z');
    return `<trkpt lat="${(45.5 + i * 0.001).toFixed(4)}" lon="-73.6000"><ele>${30 + i}</ele><time>${heure}</time>
      <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${140 + 2 * i}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>
    </trkpt>`;
  }).join('\n');
  return Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RUNAX essai" xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <trk><name>Trace fictive</name><trkseg>
${points}
  </trkseg></trk>
</gpx>`,
    'utf8',
  );
}

async function importerGpx(page: Page): Promise<void> {
  await page.goto('/outils/import');
  await page.getByLabel('Choisir un fichier GPX, TCX ou FIT').setInputFiles({
    name: 'trace-fictive.gpx',
    mimeType: 'application/gpx+xml',
    buffer: gpxFictif(),
  });
  await expect(page.getByRole('heading', { name: 'Résumé de trace-fictive.gpx' })).toBeVisible();
}

test('l’inscription refuse un âge sous le minimum du pays choisi et ne renvoie pas la date', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    const pseudo = `test-age-${randomBytes(3).toString('hex')}`;
    // 14 ans et demi : assez pour le Québec (14 ans), pas pour la France (15 ans).
    await remplirInscription(page, pseudo, 'FR', naissanceA14AnsEtDemi());
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(
      page.getByText('RUNAX est ouvert à partir de 15 ans pour France. Vous ne pouvez pas encore créer de compte.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/compte\/inscription$/);
    await expect(page.getByLabel('Date de naissance')).toHaveValue('');
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});

test('la fréquence cardiaque d’un fichier n’est gardée qu’avec l’accord, et le retrait l’efface', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    const pseudo = `test-sante-${randomBytes(3).toString('hex')}`;
    await remplirInscription(page, pseudo, 'CA-QC', '1990-05-20');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/mon-espace$/);

    // 1. Sans accord : la fréquence est lue dans le navigateur, mais elle ne serait pas gardée.
    await importerGpx(page);
    await expect(page.getByText('La fréquence cardiaque n’est pas gardée')).toBeVisible();
    await page.getByRole('link', { name: 'Confidentialité et données' }).first().click();
    await expect(page).toHaveURL(/\/mon-espace\/confidentialite/);
    await expect(page.getByText('Aucun accord.')).toBeVisible();

    // 2. L'accord exige la case cochée.
    await page.getByRole('button', { name: 'Donner mon accord' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Cochez la case pour donner votre accord' })).toBeVisible();
    await page.getByLabel(/J’accepte que RUNAX garde la fréquence cardiaque/).check();
    await page.getByRole('button', { name: 'Donner mon accord' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré' })).toBeVisible();
    await expect(page.getByText(/Accord donné le/)).toBeVisible();
    await verifierAccessibilite(page);

    // 3. Avec l'accord : la sortie importée garde la fréquence moyenne (150) et maximale (160).
    await importerGpx(page);
    await expect(page.getByText('La fréquence cardiaque sera gardée avec la sortie')).toBeVisible();
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
    const adresseSortie = page.url();
    await expect(page.getByText('150 bpm')).toBeVisible();
    await expect(page.getByText('160 bpm')).toBeVisible();
    await verifierAccessibilite(page);

    // 4. Retrait : les valeurs sont effacées, la preuve de l'accord passé reste dans l'historique.
    await page.goto('/mon-espace/confidentialite');
    await expect(page.getByText('1 sortie porte une fréquence cardiaque.')).toBeVisible();
    await page.getByRole('button', { name: 'Retirer mon accord' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord retiré' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Accords donnés, avec la version du texte lu' })).not.toContainText(
      'En cours',
    );
    await page.goto(adresseSortie);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('150 bpm')).toHaveCount(0);
    await expect(page.getByText('160 bpm')).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});

test('le choix des témoins est gardé avec sa date et redemandé après six mois', async ({ browser }, testInfo) => {
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Tout refuser' }).click();
    await expect(page.getByRole('button', { name: 'Tout refuser' })).toHaveCount(0);
    const garde = await page.evaluate(() => window.localStorage.getItem('runax-temoins'));
    expect(JSON.parse(garde ?? 'null')).toMatchObject({ choix: 'refuse', version: expect.any(String) });

    // Un choix daté de sept mois : le bandeau revient au chargement suivant.
    await page.evaluate(() => {
      const date = new Date();
      date.setUTCMonth(date.getUTCMonth() - 7);
      const ancien = JSON.parse(window.localStorage.getItem('runax-temoins') ?? '{}') as Record<string, unknown>;
      window.localStorage.setItem('runax-temoins', JSON.stringify({ ...ancien, date: date.toISOString() }));
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Tout refuser' })).toBeVisible();

    // Un ancien choix, gardé sans date ni version, est redemandé une fois.
    await page.evaluate(() => window.localStorage.setItem('runax-temoins', 'refuse'));
    await page.reload();
    await expect(page.getByRole('button', { name: 'Tout refuser' })).toBeVisible();
  } finally {
    await contexte.close();
  }
});
