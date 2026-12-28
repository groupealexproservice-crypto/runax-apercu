import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { dateDuJour, ajouterJoursIso } from '../../lib/domain/validation';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
const BOUTON_FR = 'Télécharger mon rapport charge et volume (JSON)';
const BOUTON_EN = 'Download my load and volume report (JSON)';
const ROUTE = '/api/rapport-charge-volume';
const ENTETES = {
  origin: SERVEUR,
  'sec-fetch-site': 'same-origin',
  'content-type': 'application/x-www-form-urlencoded',
};

async function telecharger(page: Page, bouton: string) {
  const action = page.getByRole('button', { name: bouton, exact: true });
  await expect(action).toBeVisible({ timeout: 10_000 });
  const [fichier] = await Promise.all([
    page.waitForEvent('download', { timeout: 20_000 }),
    action.click({ timeout: 10_000 }),
  ]);
  expect(fichier.suggestedFilename()).toBe('runax-charge-volume.json');
  expect(await fichier.failure()).toBeNull();
  const texte = await readFile(await fichier.path(), 'utf8');
  expect(texte).not.toMatch(/PRIVATE_E2E|example\.test|fcMoyenne|fcMax|traceGps|"rpe"|strava/i);
  return JSON.parse(texte);
}

async function saisir(page: Page, date: string, distance: string, duree: string, effort: string) {
  await page.goto('/mon-espace/sorties/nouvelle');
  // Noms accessibles exacts observés dans les traces PR58, interfaces FR réelles.
  const champDate = page.getByLabel('Date de la sortie', { exact: true });
  await expect(champDate).toBeVisible({ timeout: 10_000 });
  await champDate.fill(date, { timeout: 10_000 });
  await page.getByLabel('Titre (facultatif)', { exact: true }).fill('PRIVATE_E2E', { timeout: 10_000 });
  await page.getByLabel('Distance (km)', { exact: true }).fill(distance, { timeout: 10_000 });
  await page.getByLabel('Durée', { exact: true }).fill(duree, { timeout: 10_000 });
  await page.getByLabel('Effort ressenti, de 1 à 10 (facultatif)', { exact: true }).fill(effort, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Enregistrer la sortie', exact: true }).click({ timeout: 10_000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PRIVATE_E2E');
}

test('REPORTS-MVP-02 : téléchargements privés volontaires FR/EN, A/B et refus des autres sujets', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  // Les deux membres utilisent le même serveur bilingue et le même dépôt (JSON ou PG).
  const a = await ouvrirMembre(browser, testInfo, 'rpta', { baseURL: SERVEUR });
  const b = await ouvrirMembre(browser, testInfo, 'rptb', { baseURL: SERVEUR });
  try {
    const aujourdHui = dateDuJour(new Date());
    await saisir(a.page, aujourdHui, '0,001', '0:01', '1');
    await a.page.goto('/mon-espace/recap');
    await expect(a.page.getByRole('heading', { name: 'Rapport scientifique privé (essai)' })).toBeVisible();
    const zero = await telecharger(a.page, BOUTON_FR);
    expect(zero.mesures).toMatchObject([
      { etat: 'complete', valeur: 0, natureValeur: 'total-connu' },
      { etat: 'complete', valeur: 1 },
    ]);

    await saisir(a.page, ajouterJoursIso(aujourdHui, -1), '2', '10:00', '');
    await a.page.goto('/mon-espace/recap');
    const partiel = await telecharger(a.page, BOUTON_FR);
    expect(partiel.mesures).toMatchObject([
      {
        etat: 'partielle',
        valeur: 0,
        natureValeur: 'sous-total-connu',
        eligibleComparaison: false,
        couverture: { connues: 1, inconnues: 1 },
      },
      { etat: 'complete', valeur: 2001 },
    ]);
    expect(partiel.comparaison).toBeNull();

    // Même route et session B, sans possibilité de choisir A. La page est vraiment anglaise, le fichier bilingue.
    await b.page.goto('/en/mon-espace/recap');
    await expect(b.page.getByRole('heading', { name: 'Private scientific report (test)' })).toBeVisible();
    const vide = await telecharger(b.page, BOUTON_EN);
    expect(vide.mesures).toMatchObject([
      { etat: 'vide', valeur: null },
      { etat: 'vide', valeur: null },
    ]);
    expect(vide.mesures[0].motifAbstention.en).toContain('No retained sessions');

    const reponse = await a.page.request.post(ROUTE, { data: 'rapport=charge-volume', headers: ENTETES });
    expect(reponse.status()).toBe(200);
    expect(reponse.headers()['cache-control']).toContain('no-store');
    expect(reponse.headers()['content-disposition']).toBe('attachment; filename="runax-charge-volume.json"');
    expect(await reponse.json()).toEqual(partiel);
    const cible = await b.page.request.post(ROUTE + '?usagerId=' + encodeURIComponent(a.pseudo), {
      data: 'rapport=charge-volume',
      headers: ENTETES,
    });
    expect(cible.status()).toBe(400);
    expect(cible.headers()['content-disposition']).toBeUndefined();
    const site = await b.page.request.post(ROUTE, {
      data: 'rapport=charge-volume',
      headers: { ...ENTETES, origin: 'https://other.example.test' },
    });
    expect(site.status()).toBe(403);
    expect((await b.page.request.get(ROUTE)).status()).toBe(405);

    const sansSession = await browser.newContext({ baseURL: SERVEUR });
    try {
      const refus = await sansSession.request.post(ROUTE, { data: 'rapport=charge-volume', headers: ENTETES });
      expect(refus.status()).toBe(401);
      expect(refus.headers()['cache-control']).toContain('no-store');
      expect(refus.headers()['content-disposition']).toBeUndefined();
    } finally {
      await sansSession.close();
    }
  } finally {
    await a.contexte.close();
    await b.contexte.close();
  }
});
