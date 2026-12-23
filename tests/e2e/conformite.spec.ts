import { randomBytes, randomInt } from 'node:crypto';
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { CLE_TEMOINS, VERSION_TEMOINS } from '../../lib/domain/temoins';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { FICHIER_GPX, gpxFictif } from './fichiers';

/**
 * Parcours de conformité (C1, C4) : âge minimal selon le pays, accord pour la fréquence cardiaque d'un fichier importé
 * et retrait de cet accord, échéance du choix des témoins, choix exprès pour les positions GPS d'un fichier et zones
 * de confidentialité gardées dans le navigateur. Les comptes sont des comptes de test (pseudos « test-… », adresses
 * en .test) ; le fichier GPX est fabriqué par les parcours (tests/e2e/fichiers.ts) : une trace fictive de onze points.
 */

interface Session {
  contexte: BrowserContext;
  page: Page;
}

/** Adresse distincte par navigateur de test : les limites de tentatives ne se mélangent pas entre comptes. */
function adresseDeTest(): string {
  return `198.51.100.${randomInt(1, 255)}`;
}

async function ouvrir(browser: Browser, testInfo: TestInfo, options: BrowserContextOptions = {}): Promise<Session> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    ...options,
    locale: 'fr-CA',
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': adresseDeTest() },
  });
  return { contexte, page: await contexte.newPage() };
}

/** Remplit le formulaire d'inscription, sans l'envoyer. */
async function remplirInscription(page: Page, pseudo: string, pays: string, naissance: string): Promise<void> {
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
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

/** Les deux choix exprès de l'import (C4) ; rien ne peut être choisi avant l'hydratation de la page. */
function choixGps(page: Page) {
  return {
    sans: page.getByLabel('Ne pas utiliser les positions', { exact: true }),
    avec: page.getByLabel('Utiliser les positions, dans ce navigateur seulement', { exact: true }),
    fichier: page.getByLabel('Choisir un fichier GPX, TCX ou FIT'),
  };
}

async function importerGpx(page: Page): Promise<void> {
  await page.goto('/outils/import');
  const { avec, fichier } = choixGps(page);
  await avec.check();
  await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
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
      page.getByText(
        'BENEX ATHLETIC est ouvert à partir de 15 ans pour France. Vous ne pouvez pas encore créer de compte.',
      ),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/compte\/inscription$/);
    await expect(page.getByLabel('Date de naissance')).toHaveValue('');
    // Seule la date est effacée : le pays choisi reste affiché, comme les autres champs.
    await expect(page.getByLabel('Pays ou région de résidence')).toHaveValue('FR');
    await expect(page.getByLabel('Pseudo public')).toHaveValue(pseudo);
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
    await page.getByLabel(/J’accepte que BENEX ATHLETIC garde la fréquence cardiaque/).check();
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

test('un bilan de récupération ne se remplit qu’avec l’accord, et le retrait l’efface', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    const pseudo = `test-bilan-${randomBytes(3).toString('hex')}`;
    await remplirInscription(page, pseudo, 'CA-QC', '1990-05-20');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/mon-espace$/);

    // 1. Sans accord : le texte de l'accord et sa case, aucun champ de bilan ; la case est obligatoire.
    const fatigue = page.getByLabel('Fatigue, de 1 à 5');
    const donner = page.getByRole('button', { name: 'Accepter les bilans de récupération' });
    await expect(donner).toBeVisible();
    await expect(fatigue).toHaveCount(0);
    await donner.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Cochez la case pour donner votre accord' })).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Avec l'accord : la réponse reste affichée et le bilan se remplit.
    await page.getByLabel(/J’accepte que BENEX ATHLETIC garde mes bilans de récupération/).check();
    await donner.click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    await expect(donner).toHaveCount(0);
    await fatigue.selectOption('2');
    await page.getByLabel('Durée du sommeil').fill('7 h 30');
    await page.getByRole('button', { name: 'Enregistrer le bilan' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Bilan du jour enregistré.' })).toBeVisible();
    await expect(page.getByText('Sommeil : données partielles, 1 sur 7 jours.')).toBeVisible();
    await verifierAccessibilite(page);

    // 3. Confidentialité compte ce bilan ; l'export le contient.
    const bilansExportes = async () => {
      const reponse = await page.request.get('/mon-espace/export');
      return ((await reponse.json()) as { bilansRecuperation: unknown[] }).bilansRecuperation;
    };
    expect(await bilansExportes()).toEqual([expect.objectContaining({ fatigue: 2, sommeilMin: 450 })]);
    await page.goto('/mon-espace/confidentialite');
    await expect(page.getByText('1 bilan est gardé.')).toBeVisible();

    // 4. Retrait : le bilan est effacé, la preuve de l'accord passé reste, et Aujourd'hui redemande l'accord.
    await page.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord retiré. Vos bilans' })).toBeVisible();
    await expect(page.getByText('Aucun accord pour les bilans de récupération.')).toBeVisible();
    const historique = page.getByRole('table', { name: 'Accords donnés, avec la version du texte lu' });
    await expect(historique).toContainText('Bilans de récupération et alertes de santé');
    await expect(historique).not.toContainText('En cours');
    expect(await bilansExportes()).toEqual([]);
    await page.goto('/mon-espace');
    await expect(donner).toBeVisible();
    await expect(fatigue).toHaveCount(0);
    await expect(page.getByText('Sommeil : non renseigné sur les 7 derniers jours.')).toBeVisible();
  } finally {
    await contexte.close();
  }
});

test('les positions d’un fichier ne servent qu’après un choix exprès, les zones restent dans le navigateur et le tracé gardé ne contient pas de coordonnées', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrir(browser, testInfo);
  const envois: string[] = [];
  page.on('request', (requete) => {
    const corps = requete.postData();
    if (corps) envois.push(corps);
  });
  try {
    const pseudo = `test-gps-${randomBytes(3).toString('hex')}`;
    await remplirInscription(page, pseudo, 'CA-QC', '1990-05-20');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/mon-espace$/);

    // 1. Aucun choix : le fichier ne peut pas encore être choisi.
    await page.goto('/outils/import');
    const { sans, avec, fichier } = choixGps(page);
    await expect(sans).toBeEnabled();
    await expect(sans).not.toBeChecked();
    await expect(avec).not.toBeChecked();
    await expect(fichier).toBeDisabled();
    await verifierAccessibilite(page);

    // 2. Sans les positions : durée et fréquence lues, mais ni distance, ni allure par kilomètre, ni tracé.
    await sans.check();
    await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
    await expect(page.getByRole('heading', { name: 'Résumé de trace-fictive.gpx' })).toBeVisible();
    await expect(
      page.getByText('Positions non utilisées : ce fichier ne donne pas la distance sans elles.'),
    ).toBeVisible();
    await expect(page.getByRole('table', { name: 'Temps et allure par kilomètre' })).toHaveCount(0);
    await expect(page.getByRole('img', { name: /Tracé de la sortie/ })).toHaveCount(0);
    await expect(page.getByLabel('Distance (km)')).toHaveValue('');
    await expect(page.getByLabel('Durée', { exact: true })).toHaveValue('5:00');
    await expect(page.getByText('Complétez la distance et la durée que le fichier ne donne pas')).toBeVisible();

    // 3. Avec les positions : distance, allure par kilomètre et tracé, calculés dans le navigateur ; début et fin
    //    masqués sur 200 m par défaut (4 points sur 11).
    await avec.check();
    await expect(page.getByRole('table', { name: 'Temps et allure par kilomètre' })).toBeVisible();
    await expect(page.getByLabel('Distance (km)')).toHaveValue(/^1\.1\d\d$/);
    await expect(page.getByRole('img', { name: /Tracé de la sortie, sans fond de carte/ })).toBeVisible();
    await expect(page.getByText('4 points sur 11 masqués (début et fin de la trace).')).toBeVisible();

    // 4. Une zone de 800 m autour du départ : son centre est décalé d'au plus 400 m, elle masque donc au moins les
    //    quatre premiers points (jusqu'à 333 m du départ).
    await page.locator('summary', { hasText: 'Zones de confidentialité' }).click();
    await page.getByLabel('Rayon de la zone').selectOption('800');
    await page.getByRole('button', { name: 'Autour du départ' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Zone ajoutée autour du départ' })).toBeVisible();
    await expect(page.getByText(/^Zone 1\s: rayon 800\sm, ajoutée le/)).toBeVisible();
    const bilan = page.getByText(/points sur 11 masqués \(début et fin de la trace, zones de confidentialité\)/);
    await expect(bilan).toBeVisible();
    const masques = Number(/(\d+) points sur 11/.exec((await bilan.textContent()) ?? '')?.[1] ?? 0);
    expect(masques).toBeGreaterThanOrEqual(6);
    await verifierAccessibilite(page);

    // 5. Après rechargement : le choix et la zone sont gardés par le navigateur, pas par BENEX ATHLETIC.
    await page.reload();
    await expect(avec).toBeChecked();
    await expect(page.locator('summary', { hasText: 'début et fin masqués sur 200 m, 1 zone' })).toBeVisible();
    const garde = await page.evaluate(() => window.localStorage.getItem('runax-confidentialite-gps'));
    expect(JSON.parse(garde ?? 'null')).toMatchObject({
      version: 1,
      utiliserPositions: true,
      masqueDepartArriveeM: 200,
      zones: [{ rayonM: 800 }],
    });

    // 6. Enregistrement : ni le fichier, ni les zones, ni aucune position ne partent. Seul un dessin sans coordonnées
    //    accompagne la sortie. Cette trace fictive mesure environ 1,1 km : après les masques, il en reste assez.
    await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
    expect(envois.length).toBeGreaterThan(0);
    for (const corps of envois) expect(corps).not.toMatch(/trkpt|runax-confidentialite-gps|zone-|45\.5|-73\.6/);
    await expect(
      page
        .getByRole('img', { name: /Tracé de .+, sans fond de carte/ })
        .or(page.getByText('Tracé masqué pour confidentialité')),
    ).toBeVisible();

    // 7. Effacer les réglages : le choix est redemandé avant tout nouvel import.
    await page.goto('/outils/import');
    await page.locator('summary', { hasText: 'Zones de confidentialité' }).click();
    await page.getByRole('button', { name: 'Effacer mes réglages GPS de ce navigateur' }).click();
    await expect(sans).not.toBeChecked();
    await expect(avec).not.toBeChecked();
    await expect(fichier).toBeDisabled();
    expect(await page.evaluate(() => window.localStorage.getItem('runax-confidentialite-gps'))).toBeNull();
  } finally {
    await contexte.close();
  }
});

test('le choix des témoins est gardé avec sa date et redemandé après six mois', async ({ browser }, testInfo) => {
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    await page.goto('/');
    await refuserTemoins(page);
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

/**
 * Retient les fichiers de l'application (JavaScript de Next.js) jusqu'à l'appel de la fonction rendue : la page est
 * lisible, comme sur un téléphone au réseau lent, mais rien de l'application n'a encore tourné.
 */
async function retenirApplication(contexte: BrowserContext): Promise<() => void> {
  let liberer = () => {};
  const attente = new Promise<void>((resolve) => {
    liberer = resolve;
  });
  await contexte.route('**/_next/static/**/*.js', async (route) => {
    await attente;
    await route.continue();
  });
  return liberer;
}

test('le bandeau de témoins paraît et répond avant le chargement de l’application', async ({ browser }, testInfo) => {
  const { contexte, page } = await ouvrir(browser, testInfo, { serviceWorkers: 'block' });
  try {
    const liberer = await retenirApplication(contexte);
    const bandeau = page.locator('section.cookie');

    // Première visite : visible tout de suite, détails compris, et les deux boutons entiers sur un écran de 320 px.
    await page.goto('/', { waitUntil: 'commit' });
    await expect(bandeau).toBeVisible();
    await page.getByText('Personnaliser', { exact: true }).click();
    await expect(page.getByText("Mesure d'audience", { exact: true })).toBeVisible();
    await verifierAccessibilite(page);
    const affiche = page.viewportSize()!;
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await bandeau.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    await page.setViewportSize(affiche);

    // Refus : masqué et gardé aussitôt. L'application, pas encore là, n'a pas retiré le bandeau de la page.
    await page.getByRole('button', { name: 'Tout refuser' }).click();
    await expect(bandeau).toBeHidden();
    await expect(bandeau).toHaveCount(1);
    const garde = await page.evaluate((cle) => window.localStorage.getItem(cle), CLE_TEMOINS);
    expect(JSON.parse(garde ?? 'null')).toEqual({
      choix: 'refuse',
      version: VERSION_TEMOINS,
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });

    // Page suivante : le choix est connu, le bandeau reste masqué dès la lecture de la page.
    await page.goto('/apprendre', { waitUntil: 'commit' });
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(bandeau).toHaveCount(1);
    await expect(bandeau).toBeHidden();

    // L'application arrive : elle reprend le choix, et le pied de page rouvre le bandeau.
    liberer();
    await expect(bandeau).toHaveCount(0);
    await page.getByRole('button', { name: 'Gérer les témoins' }).click();
    await expect(bandeau).toBeVisible();
  } finally {
    await contexte.close();
  }
});

test('sans stockage ni application, le choix des témoins vaut pour la page ; sans JavaScript, rien n’est demandé', async ({
  browser,
}, testInfo) => {
  const refuse = await ouvrir(browser, testInfo, { serviceWorkers: 'block' });
  try {
    // Navigateur qui refuse le stockage : le choix fait avant l'application tient encore une fois qu'elle est là.
    await refuse.contexte.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('Stockage refusé', 'SecurityError');
        },
      });
    });
    const liberer = await retenirApplication(refuse.contexte);
    await refuse.page.goto('/', { waitUntil: 'commit' });
    await refuse.page.getByRole('button', { name: 'Tout refuser' }).click();
    liberer();
    await expect(refuse.page.locator('section.cookie')).toHaveCount(0);
    await refuse.page.getByRole('button', { name: 'Gérer les témoins' }).click();
    await refuse.page.getByRole('button', { name: 'Tout accepter' }).click();
    await expect(refuse.page.locator('section.cookie')).toHaveCount(0);
  } finally {
    await refuse.contexte.close();
  }

  // Sans JavaScript, le choix ne pourrait pas être gardé, et rien n'est installé : le bandeau reste masqué.
  const sansScript = await ouvrir(browser, testInfo, { javaScriptEnabled: false });
  try {
    await sansScript.page.goto('/');
    await expect(sansScript.page.getByRole('contentinfo')).toBeVisible();
    await expect(sansScript.page.locator('section.cookie')).toBeHidden();
  } finally {
    await sansScript.contexte.close();
  }
});

test('au clavier, la question des témoins vient en premier, puis la page ; rouverte, elle rend la main au pied de page', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrir(browser, testInfo);
  try {
    const actif = page.locator(':focus');
    await page.goto('/');
    for (const nom of ['Aller au contenu', 'Tout accepter', 'Tout refuser']) {
      await page.keyboard.press('Tab');
      await expect(actif).toHaveText(nom);
    }

    // Le choix fait, la tabulation reprend au début de la page, pas à la fin.
    await page.keyboard.press('Enter');
    await expect(page.locator('section.cookie')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(actif).toHaveAccessibleName('Accueil BENEX ATHLETIC');

    // Rouvert depuis le pied de page : la question reçoit le focus, puis le rend au bouton une fois la réponse donnée.
    const gerer = page.getByRole('button', { name: 'Gérer les témoins' });
    await gerer.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Témoins (cookies)' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(actif).toHaveText('Tout accepter');
    await page.keyboard.press('Enter');
    await expect(page.locator('section.cookie')).toHaveCount(0);
    await expect(gerer).toBeFocused();
  } finally {
    await contexte.close();
  }
});
