import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { defautsAuClavier } from './controles';
import { controlerEcran } from './ecrans';
import { ouvrirMembre, ouvrirPlus } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Récupération dans le temps : l'accord d'abord, le bilan du jour, les jours d'avant, puis le retrait, qui efface tout.
 * Compte et bilans fictifs.
 */
const PAGE = '/mon-espace/recuperation';
const NOTE = 'Note fictive : réveil tôt.';

/** Jours avant aujourd'hui, fatigue, minutes de sommeil et qualité ; les autres jours restent vides. */
const PASSES: readonly (readonly [number, number | null, number | null, number | null])[] = [
  ...([
    [1, 2, 445, 4],
    [2, 3, 390, 3],
    [4, 4, 350, 2],
    [5, 5, null, 1],
    [6, 2, 480, 5],
  ] as const),
  ...([
    [8, 3, 430, 3],
    [9, 3, 415, 3],
    [12, 1, 500, 5],
    [13, null, 465, null],
  ] as const),
  ...([
    [15, 4, 375, 2],
    [18, 3, 420, 3],
  ] as const),
  ...([
    [21, 2, 450, 4],
    [22, 2, 455, 4],
    [23, 1, 470, 4],
    [24, 2, 440, 4],
    [27, 3, 405, 3],
  ] as const),
];

/**
 * Un bilan ne se note que le jour même : ceux d'avant sont écrits dans la base des parcours. Sur le fichier JSON, partagé
 * par les parcours qui tournent en parallèle, une écriture extérieure au serveur pourrait effacer celle d'un autre.
 */
async function ecrireLesJoursPasses(pseudo: string, aujourdhui: string): Promise<void> {
  const client = new pg.Client({ connectionString: process.env.RUNAX_DATABASE_URL, application_name: 'runax-e2e' });
  await client.connect();
  try {
    for (const [recul, ...reponses] of PASSES) {
      const jour = ajouterJoursIso(aujourdhui, -recul);
      await client.query(
        `INSERT INTO bilans_recuperation (athlete_id, date_bilan, fatigue, sommeil_min, qualite_sommeil, saisi_le)
         SELECT id, $2, $3, $4, $5, $6 FROM usagers WHERE pseudo_normalise = $1`,
        [pseudo, jour, ...reponses, `${jour}T12:00:00.000Z`],
      );
    }
  } finally {
    await client.end();
  }
}

const bilans = (page: Page, nom = /^Bilans du /) => page.getByRole('region', { name: nom });

test('récupération : l’accord, le bilan du jour, les jours d’avant, puis le retrait qui efface tout', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(150_000);
  const bilingue = { timezoneId: 'America/Montreal', baseURL: `http://localhost:${PORT_LANGUES_E2E}` };
  const anonyme = await browser.newContext({ ...testInfo.project.use, ...bilingue });
  const refus = await anonyme.request.get(PAGE, { maxRedirects: 0 });
  expect(refus.status()).toBe(307);
  expect(refus.headers()['location']).toContain('/compte/connexion');
  await anonyme.close();

  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'recuperation', bilingue);
  const aujourdhui = dateDuJour(new Date());
  try {
    // 1. Par le menu. Sans accord : le texte à lire, et rien d'autre.
    await (await ouvrirPlus(page)).getByRole('link', { name: 'Récupération', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
    await expect(page.getByRole('heading', { name: 'Votre accord', exact: true })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByLabel('Fatigue, de 1 à 5')).toHaveCount(0);
    await controlerEcran(page, 'recuperation-sans-accord');

    // 2. L'accord donné ici ouvre le bilan du jour, sur la même page.
    await page.getByLabel(/J’accepte que RUNAX garde mes bilans de récupération/).check();
    await page.getByRole('button', { name: 'Accepter les bilans de récupération' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    await expect(page.getByText(/^Aucun bilan pour l’instant\./)).toBeVisible();
    await controlerEcran(page, 'recuperation-vide');

    // 3. Un premier bilan : une ligne remplie, six vides, aucune moyenne.
    await page.getByRole('link', { name: 'Noter le bilan du jour' }).click();
    await page.getByLabel('Fatigue, de 1 à 5').selectOption('3');
    await page.getByLabel('Durée du sommeil').fill('7 h 30');
    await page.getByLabel('Note', { exact: true }).fill(NOTE);
    await page.getByRole('button', { name: 'Enregistrer le bilan' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Bilan du jour enregistré.' })).toBeVisible();
    await expect(bilans(page).getByRole('row')).toHaveCount(8);
    await expect(bilans(page).getByRole('row').nth(1)).toContainText(/3 · modérée.*7\s?h\s?30.*Sans réponse/);
    await expect(bilans(page).getByText('Aucun bilan', { exact: true })).toHaveCount(6);
    await expect(page.getByText(/^Trop peu de réponses pour une moyenne/)).toBeVisible();
    await expect(page.getByText(NOTE).first()).toBeHidden();
    await page.getByText('Lire votre note').click();
    await expect(page.getByRole('listitem').filter({ hasText: NOTE })).toBeVisible();
    await controlerEcran(page, 'recuperation-premier-jour');

    // 4. Vingt-huit jours : le clavier traverse la page, et chaque semaine a sa ligne.
    const enBase = process.env.RUNAX_STOCKAGE?.trim() === 'postgres';
    if (enBase) await ecrireLesJoursPasses(pseudo, aujourdhui);
    await page.getByRole('link', { name: '28 jours', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${PAGE}\\?jours=28$`));
    await expect(bilans(page).getByRole('row')).toHaveCount(29);
    await expect(bilans(page).getByText('Aucun bilan', { exact: true })).toHaveCount(enBase ? 11 : 27);
    if (enBase) {
      const moyennes = page.getByRole('region', { name: /^Moyennes du / });
      await expect(moyennes.getByRole('row')).toHaveCount(5);
      await expect(moyennes.getByRole('row').nth(3)).toContainText('Trop peu : 2 réponses');
    }
    expect(await defautsAuClavier(page)).toEqual([]);
    await controlerEcran(page, 'recuperation-28-jours');

    // 5. En anglais.
    await page.goto(`/en${PAGE}`);
    await expect(bilans(page, /^Check-ins from /).getByRole('row')).toHaveCount(8);
    await controlerEcran(page, 'recuperation-anglais');

    // 6. L'accord retiré, tout est effacé : la page n'a plus que le texte.
    await page.goto(PAGE);
    await page.getByRole('link', { name: 'Accord et export de vos données' }).click();
    await page.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Accord retiré.' })).toBeVisible();
    await page.goto(`${PAGE}?jours=28`);
    await expect(page.getByRole('heading', { name: 'Votre accord', exact: true })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText(NOTE)).toHaveCount(0);
  } finally {
    await contexte.close();
  }
});
