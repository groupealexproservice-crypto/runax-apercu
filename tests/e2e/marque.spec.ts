import { readdirSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { MARQUE } from '../../lib/ecosysteme/marque';
import { localePath, locales } from '../../lib/i18n/locales';
import { pagesTraduites, pageTraduite } from '../../lib/i18n/pages';
import { ANCIENNE_CLE_THEME } from '../../lib/theme';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';
import { PAGES_EQUIPE_FERMEES, PORT_LANGUES_E2E } from './serveurs';

/**
 * Le nom public, relu dans ce que le site envoie : chaque page à adresse fixe, en français et en anglais, pour un visiteur,
 * pour un membre et pour l'équipe, une adresse inconnue, le manifeste de l'application et la page hors ligne.
 * tests/unit/nom-et-prix.test.ts relit le code.
 */
const SITE = `http://localhost:${PORT_LANGUES_E2E}`;
const ANCIEN_NOM = /.{0,60}benex.{0,60}/gis;

/** Les pages traduites, et la seule qui n'existe qu'en français : son palmarès attend sa validation. */
const PAGES = [...pagesTraduites('en').filter((page) => !page.includes('[')), '/athlete-et-coach'];
const PUBLIQUES = PAGES.filter((page) => !page.startsWith('/mon-espace'));
/** Une adresse introuvable pour qui n'est pas coach : l'équipe l'ouvre plus bas, avec ce rôle. */
const DU_COACH = '/mon-espace/coach';
/** Pages de l'équipe, en français seulement, lues dans app/ : une page neuve entre ici d'elle-même. */
const DE_L_EQUIPE = readdirSync('app/administration', { recursive: true, encoding: 'utf8' })
  .filter((fichier) => /(?:^|[\\/])page\.tsx$/.test(fichier) && !fichier.includes('['))
  .map((fichier) => `/administration/${fichier.replaceAll('\\', '/')}`.replace(/\/page\.tsx$/, ''));

/** L'adresse de chaque page, dans chaque langue où elle existe. */
const adressesDe = (pages: readonly string[]) =>
  pages.flatMap((page) => locales.filter((l) => pageTraduite(l, page)).map((l) => localePath(l, page)));

/**
 * Pages dont le titre n'a pas le nom, ou qui écrivent encore l'ancien, où que ce soit dans leur code. Un seul identifiant
 * le garde, hors de ce qui se lit : la clé du thème choisi avant, lue une fois (docs/operations/marque-runax-01.md).
 */
async function pagesFautives(requete: APIRequestContext, adresses: readonly string[], statut = 200): Promise<string[]> {
  const fautes: string[] = [];
  for (const adresse of adresses) {
    const reponse = await requete.get(adresse);
    const html = (await reponse.text()).replaceAll(ANCIENNE_CLE_THEME, '');
    const titre = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
    if (reponse.status() !== statut) fautes.push(`${adresse} : ${reponse.status()}`);
    if (!titre.includes(MARQUE)) fautes.push(`${adresse} : titre « ${titre} »`);
    for (const [extrait] of html.matchAll(ANCIEN_NOM)) fautes.push(`${adresse} : ${extrait}`);
  }
  return fautes;
}

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Le même code est envoyé au téléphone et à l’ordinateur.');
  testInfo.setTimeout(180_000);
});

test('un visiteur lit le nom RUNAX sur chaque page publique, jamais l’ancien', async ({ playwright }) => {
  const visiteur = await playwright.request.newContext({ baseURL: SITE });
  const adresses = adressesDe(PUBLIQUES);
  expect(adresses.length).toBeGreaterThan(80);
  expect(await pagesFautives(visiteur, adresses)).toEqual([]);
  expect(await pagesFautives(visiteur, ['/page-inconnue', '/en/page-inconnue'], 404)).toEqual([]);
  for (const fichier of ['/manifest.webmanifest', '/hors-ligne.html', '/sw.js', '/robots.txt', '/sitemap.xml']) {
    const reponse = await visiteur.get(fichier);
    expect(reponse.status(), fichier).toBe(200);
    expect((await reponse.text()).match(ANCIEN_NOM), fichier).toBeNull();
  }
  await visiteur.dispose();
});

test('un membre lit le nom RUNAX sur chaque page, les siennes comprises, jamais l’ancien', async ({
  browser,
}, testInfo) => {
  const { contexte } = await ouvrirMembre(browser, testInfo, 'marque', { baseURL: SITE });
  expect(PAGES.length - PUBLIQUES.length).toBeGreaterThan(15);
  expect(await pagesFautives(contexte.request, adressesDe(PAGES.filter((page) => page !== DU_COACH)))).toEqual([]);
  expect(await pagesFautives(contexte.request, adressesDe([DU_COACH]), 404)).toEqual([]);
  await contexte.close();
});

test('l’équipe et un coach lisent le nom RUNAX sur chacune de leurs pages, jamais l’ancien', async ({
  browser,
}, testInfo) => {
  const adresse = `admin-marque-${testInfo.project.name}-r${testInfo.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'marque-eq', {}, adresse);
  await confirmerAdresseMembre(page, pseudo, adresse);
  await page.goto('/administration/coachs');
  await page.getByLabel('Pseudo du compte').fill(pseudo);
  await page.getByRole('button', { name: 'Accorder le rôle coach' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Rôle coach accordé à ${pseudo}` })).toBeVisible();
  expect(DE_L_EQUIPE.length).toBeGreaterThan(12);
  const ouvertes = DE_L_EQUIPE.filter((adressePage) => !PAGES_EQUIPE_FERMEES.includes(adressePage));
  expect(ouvertes).toHaveLength(DE_L_EQUIPE.length - PAGES_EQUIPE_FERMEES.length);
  expect(await pagesFautives(contexte.request, [...ouvertes, DU_COACH])).toEqual([]);
  // Une page fermée répond 404 et porte le nom ; organisations-ouvertes.spec.ts relit la même, ouverte.
  expect(await pagesFautives(contexte.request, PAGES_EQUIPE_FERMEES, 404)).toEqual([]);
  await contexte.close();
});
