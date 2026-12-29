import { expect, test, type APIRequestContext } from '@playwright/test';
import { MARQUE } from '../../lib/ecosysteme/marque';
import { localePath, locales } from '../../lib/i18n/locales';
import { pagesTraduites } from '../../lib/i18n/pages';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Le nom public, relu dans ce que le site envoie : chaque page à adresse fixe, en français et en anglais, avec et sans
 * compte, le manifeste de l'application et la page hors ligne. tests/unit/nom-et-prix.test.ts relit le code.
 */
const SITE = `http://localhost:${PORT_LANGUES_E2E}`;
const ANCIEN_NOM = /.{0,60}benex.{0,60}/gis;
const PAGES = pagesTraduites('en').filter((page) => !page.includes('['));

/** Pages dont le titre n'a pas le nom, ou qui écrivent encore l'ancien, où que ce soit dans leur code. */
async function pagesFautives(requete: APIRequestContext, pages: readonly string[]): Promise<string[]> {
  const fautes: string[] = [];
  for (const page of pages) {
    for (const langue of locales) {
      const adresse = localePath(langue, page);
      const reponse = await requete.get(`${SITE}${adresse}`);
      const html = await reponse.text();
      const titre = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
      if (reponse.status() !== 200) fautes.push(`${adresse} : ${reponse.status()}`);
      if (!titre.includes(MARQUE)) fautes.push(`${adresse} : titre « ${titre} »`);
      for (const [extrait] of html.matchAll(ANCIEN_NOM)) fautes.push(`${adresse} : ${extrait}`);
    }
  }
  return fautes;
}

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Le même code est envoyé au téléphone et à l’ordinateur.');
  testInfo.setTimeout(180_000);
});

test('les pages publiques portent le nom RUNAX, jamais l’ancien', async ({ request }) => {
  const publiques = PAGES.filter((page) => !page.startsWith('/mon-espace'));
  expect(publiques.length).toBeGreaterThan(40);
  expect(await pagesFautives(request, publiques)).toEqual([]);
  for (const fichier of ['/manifest.webmanifest', '/hors-ligne.html', '/robots.txt', '/sitemap.xml']) {
    const contenu = await (await request.get(`${SITE}${fichier}`)).text();
    expect(contenu.match(ANCIEN_NOM), fichier).toBeNull();
  }
});

test('les pages d’un compte portent le nom RUNAX, jamais l’ancien', async ({ browser }, testInfo) => {
  const { contexte } = await ouvrirMembre(browser, testInfo, 'marque', { baseURL: SITE });
  const duCompte = PAGES.filter((page) => page.startsWith('/mon-espace'));
  expect(duCompte.length).toBeGreaterThan(15);
  expect(await pagesFautives(contexte.request, duCompte)).toEqual([]);
  await contexte.close();
});
