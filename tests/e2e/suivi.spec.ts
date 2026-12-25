import { expect, test, type Browser, type TestInfo } from '@playwright/test';
import { verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';

/**
 * Chronomètre et suivi en direct. La position et l'heure sont simulées par le navigateur d'essai : ces parcours
 * contrôlent la page, pas la précision d'un vrai GPS, qui se mesure dehors avec un téléphone (docs/mise-en-ligne.md).
 */

/** Point de départ fictif, puis un point tous les 111 m vers le nord. */
const DEPART = { latitude: 45.5, longitude: -73.6 };
const position = (rang: number) => ({ ...DEPART, latitude: DEPART.latitude + rang * 0.001, accuracy: 5 });

/** Membre fictif connecté, dans son propre navigateur. `positions` : le navigateur donne la position, ou la refuse. */
function ouvrirSuivi(browser: Browser, testInfo: TestInfo, positions: boolean) {
  return ouvrirMembre(browser, testInfo, 'suivi', {
    geolocation: position(0),
    permissions: positions ? ['geolocation'] : [],
  });
}

test('suivi avec une position simulée : distance mesurée, pause, puis sortie enregistrée sans aucune coordonnée', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirSuivi(browser, testInfo, true);
  try {
    // L'heure est simulée : 35 s passent entre deux points, sans attendre. Les positions reçues par la page sont
    // comptées, pour savoir quand le suivi a repris.
    await page.clock.install();
    await page.addInitScript(() => {
      const geolocalisation = navigator.geolocation;
      const suivre = geolocalisation.watchPosition.bind(geolocalisation);
      const compteur = window as Window & { positionsRecues?: number };
      geolocalisation.watchPosition = (recevoir, ...reste) =>
        suivre(
          (recue) => {
            recevoir(recue);
            compteur.positionsRecues = (compteur.positionsRecues ?? 0) + 1;
          },
          ...reste,
        );
    });
    const positionsRecues = () =>
      page.evaluate(() => (window as Window & { positionsRecues?: number }).positionsRecues ?? 0);
    await page.goto('/mon-espace/sorties/direct');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chronomètre et suivi');
    await verifierAccessibilite(page);
    const mesures = page.getByRole('list', { name: 'Mesures de la sortie' }).locator('strong');
    await expect(mesures).toHaveText(['0:00', '—', '—']);

    // Tout ce que la page envoie pendant la sortie est gardé pour le contrôle final.
    const envois: string[] = [];
    page.on('request', (requete) => envois.push(`${requete.url()} ${requete.postData() ?? ''}`));

    await page.getByRole('button', { name: 'Démarrer avec le GPS' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Position autorisée.' })).toBeVisible();
    await expect(mesures.nth(1)).toHaveText('0 km');
    const avancer = async (rang: number, distance: string) => {
      await page.clock.runFor(35_000);
      await contexte.setGeolocation(position(rang));
      await expect(mesures.nth(1)).toHaveText(distance);
    };
    await avancer(1, '0,11 km');
    await avancer(2, '0,22 km');
    await avancer(3, '0,33 km');
    await verifierAccessibilite(page);

    // En pause, ni le temps ni la distance n'avancent, même si la personne se déplace (1,9 km ici).
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    const [temps] = await mesures.allTextContents();
    await contexte.setGeolocation(position(20));
    await page.clock.runFor(60_000);
    await expect(mesures.first()).toHaveText(temps ?? '');
    // Le navigateur peut redonner une position de moins de 2 s, en temps réel : la pause doit durer plus longtemps.
    await page.waitForTimeout(2_100);
    const avantReprise = await positionsRecues();
    await page.getByRole('button', { name: 'Reprendre' }).click();
    await expect.poll(positionsRecues).toBeGreaterThan(avantReprise);
    await expect(mesures.nth(1)).toHaveText('0,33 km');
    for (const [i, distance] of ['0,45', '0,56', '0,67', '0,78', '0,89', '1', '1,11'].entries()) {
      await avancer(21 + i, `${distance} km`);
    }
    await page.getByRole('button', { name: 'Terminer' }).click();

    // La sortie se propose avec les chiffres mesurés ; elle reste privée.
    await expect(page.getByRole('heading', { name: 'Enregistrer cette sortie' })).toBeVisible();
    await expect(page.getByLabel('Distance (km)')).toHaveValue('1.11');
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: 'Enregistrer dans mon journal' }).click();
    await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sortie chronométrée');
    await expect(page.getByRole('img', { name: 'Tracé de Sortie chronométrée, sans fond de carte' })).toBeVisible();
    await expect(page.getByText('Privée : seulement dans votre journal.')).toBeVisible();

    // Le dessin est parti, jamais une latitude ni une longitude. L'heure de départ est mise à part : ses secondes
    // peuvent s'écrire « 45.551 ».
    expect(envois.some((envoi) => envoi.includes('name="dessin"') || envoi.includes('_dessin'))).toBe(true);
    for (const envoi of envois) {
      expect(envoi.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '')).not.toMatch(/45\.5|73\.6/);
    }
  } finally {
    await contexte.close();
  }
});

test('position refusée : le chronomètre reste utilisable, et la distance se saisit à la fin', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  const { contexte, page } = await ouvrirSuivi(browser, testInfo, false);
  try {
    await page.clock.install();
    await page.goto('/mon-espace/sorties/direct');
    await page.getByRole('button', { name: 'Démarrer avec le GPS' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: /^Position refusée\. Le chronomètre est lancé seul/ }),
    ).toBeVisible();
    await page.clock.runFor(61_000);
    const mesures = page.getByRole('list', { name: 'Mesures de la sortie' }).locator('strong');
    await expect(mesures.first()).toHaveText(/^1:0\d$/);
    await expect(mesures.nth(1)).toHaveText('—');
    await page.getByRole('button', { name: 'Terminer' }).click();
    await expect(page.getByText('La distance n’a pas été mesurée : indiquez-la avant d’enregistrer.')).toBeVisible();
    await expect(page.getByLabel('Distance (km)')).toHaveValue('');
    await verifierAccessibilite(page);
  } finally {
    await contexte.close();
  }
});
