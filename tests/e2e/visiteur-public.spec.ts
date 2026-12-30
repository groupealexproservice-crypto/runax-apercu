import { randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { ADRESSES_BOUTIQUE } from '../../lib/domain/adresses-boutique';
import { MARQUE } from '../../lib/ecosysteme/marque';
import { localePath, locales } from '../../lib/i18n/locales';
import { pagesTraduites, pageTraduite } from '../../lib/i18n/pages';
import { refuserTemoins } from './controles';
import { noterSortie, viserUneCourse } from './gestes-athlete';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Ce que reçoit une personne sans compte, sur chaque page publique, en français et en anglais : RUNAX directement, sans
 * passage par une boutique, sans donnée d'un membre, sans adresse de courriel morte, hors indexation tant que
 * l'ouverture n'est pas décidée. marque.spec.ts relit le nom ; referencement.spec.ts, l'en-tête des pages ;
 * adresses-boutique.spec.ts, les liens de l'ancienne boutique.
 */
const SITE = `http://localhost:${PORT_LANGUES_E2E}`;

/** Les pages à adresse fixe hors de Mon espace, et la seule qui n'existe qu'en français. */
const PUBLIQUES = [
  ...pagesTraduites('en').filter((page) => !page.includes('[') && !page.startsWith('/mon-espace')),
  '/athlete-et-coach',
];
const ADRESSES = PUBLIQUES.flatMap((page) =>
  locales.filter((langue) => pageTraduite(langue, page)).map((langue) => localePath(langue, page)),
);
/** Pages réservées aux membres : une personne sans compte est menée à la connexion, sans rien lire d'autre. */
const RESERVEES: readonly string[] = ['/compte/politique', '/communaute/challenges', '/communaute/evenements'].flatMap(
  (page) => locales.map((langue) => localePath(langue, page)),
);

/** Une boutique, sous toutes ses formes : l'ancienne, un panier, un paiement. */
const BOUTIQUE = /shopify|\/(?:cart|checkout|collections|products|panier|boutique|shop)(?:[/?#"']|$)/i;
/** Autres sites vers lesquels une page publique peut mener. Un hôte neuf se décide, puis s'ajoute ici. */
const AUTRES_SITES: readonly string[] = [];

const enClair = (texte: string) => texte.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"');

/** Toutes les adresses qu'une page demande ou propose : liens, images, scripts, styles, formulaires. */
function adressesCitees(html: string): string[] {
  const attributs = [...html.matchAll(/\s(?:href|src|action|formaction|poster|data)="([^"]*)"/gi)].map(
    ([, a = '']) => a,
  );
  const images = [...html.matchAll(/\s(?:srcset|imagesrcset)="([^"]*)"/gi)].flatMap(([, s = '']) =>
    s.split(',').map((image) => image.trim().split(/\s/)[0] ?? ''),
  );
  return [...attributs, ...images].filter(Boolean).map(enClair);
}

/** Écarts d'une page lue sans compte et sans suivre de renvoi. */
async function ecartsDe(
  visiteur: APIRequestContext,
  adresse: string,
  prives: readonly string[] = [],
): Promise<string[]> {
  const reponse = await visiteur.get(adresse, { maxRedirects: 0 });
  const html = await reponse.text();
  const ecarts: string[] = [];
  if (reponse.status() !== 200) ecarts.push(`statut ${reponse.status()} vers ${reponse.headers()['location']}`);
  if (!/<meta name="robots" content="noindex/.test(html)) ecarts.push('indexation ouverte');
  if (!/<title>[^<]*RUNAX/.test(html)) ecarts.push('titre sans le nom');
  for (const citee of adressesCitees(html)) {
    if (BOUTIQUE.test(citee)) ecarts.push(`boutique : ${citee}`);
    if (/^(?:mailto|tel):/i.test(citee)) ecarts.push(`contact : ${citee}`);
    if (!/^(?:https?:)?\/\//i.test(citee)) continue;
    const hote = new URL(citee, SITE).host;
    if (hote !== new URL(SITE).host && hote !== 'localhost:3000' && !AUTRES_SITES.includes(hote)) {
      ecarts.push(`autre site : ${citee}`);
    }
  }
  for (const valeur of prives) if (html.includes(valeur)) ecarts.push(`donnée privée : ${valeur}`);
  return ecarts.map((ecart) => `${adresse} : ${ecart}`);
}

test.describe('chaque page publique', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Le même code est envoyé au téléphone et à l’ordinateur.');
    testInfo.setTimeout(180_000);
  });

  test('s’ouvre sans compte ni renvoi, sans boutique ni autre site, hors indexation', async ({ playwright }) => {
    const visiteur = await playwright.request.newContext({ baseURL: SITE });
    expect(ADRESSES.length).toBeGreaterThan(80);
    const ecarts: string[] = [];
    for (const adresse of ADRESSES) {
      if (!RESERVEES.includes(adresse)) ecarts.push(...(await ecartsDe(visiteur, adresse)));
    }
    expect(ecarts).toEqual([]);
    for (const adresse of RESERVEES) {
      const reponse = await visiteur.get(adresse, { maxRedirects: 0 });
      expect(ADRESSES, adresse).toContain(adresse);
      expect([adresse, reponse.status()]).toEqual([adresse, 307]);
      expect(reponse.headers()['location'], adresse).toMatch(/^(?:\/en)?\/compte\/connexion\?suite=/);
    }
    await visiteur.dispose();
  });

  test('ne montre rien d’un membre qui n’a rien partagé', async ({ browser, playwright }, testInfo) => {
    const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'visiteur', { baseURL: SITE });
    const temoin = randomBytes(4).toString('hex');
    const sortie = await noterSortie(page, {
      titre: `Sortie témoin ${temoin}`,
      date: '2026-12-10',
      km: '8,4',
      duree: '46:12',
    });
    const objectif = await viserUneCourse(page, {
      titre: `Course témoin ${temoin}`,
      distance: '10 km',
      date: '2027-05-15',
    });
    const prives = [pseudo, temoin, ...[sortie, objectif].map((adresse) => adresse.split('/').at(-1) ?? '')];
    expect(prives.every((valeur) => valeur.length >= 8)).toBe(true);

    const visiteur = await playwright.request.newContext({ baseURL: SITE });
    const ecarts: string[] = [];
    for (const adresse of [...ADRESSES, '/sitemap.xml', '/robots.txt', '/api/sante']) {
      const texte = await (await visiteur.get(adresse)).text();
      for (const valeur of prives) if (texte.includes(valeur)) ecarts.push(`${adresse} : ${valeur}`);
    }
    // Les adresses privées elles-mêmes mènent à la connexion, sans rien dire de ce qu'elles contiennent.
    for (const adresse of ['/mon-espace', sortie, objectif].flatMap((a) => [a, `/en${a}`])) {
      const reponse = await visiteur.get(adresse, { maxRedirects: 0 });
      const texte = await reponse.text();
      if (reponse.status() === 200) ecarts.push(`${adresse} : ouverte sans compte`);
      for (const valeur of [pseudo, `témoin ${temoin}`])
        if (texte.includes(valeur)) ecarts.push(`${adresse} : ${valeur}`);
    }
    expect(ecarts).toEqual([]);
    await visiteur.dispose();
    await contexte.close();
  });
});

for (const langue of locales) {
  test(`l’adresse racine ouvre RUNAX directement, sans appeler un autre site (${langue})`, async ({
    browser,
  }, testInfo) => {
    const contexte = await browser.newContext({ ...testInfo.project.use, baseURL: SITE });
    const page = await contexte.newPage();
    const ailleurs: string[] = [];
    page.on('request', (requete) => {
      const adresse = new URL(requete.url());
      if (/^https?:$/.test(adresse.protocol) && adresse.host !== new URL(SITE).host) ailleurs.push(requete.url());
    });
    const reponse = await page.goto(localePath(langue, '/'));
    expect(reponse?.status()).toBe(200);
    expect(reponse?.request().redirectedFrom(), 'aucun renvoi').toBeNull();
    await refuserTemoins(page, langue === 'fr' ? 'Tout refuser' : 'Reject all');
    await expect(page).toHaveTitle(new RegExp(MARQUE));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('link', { name: MARQUE })).toBeVisible();
    // Toute la page, images différées comprises, puis les entrées principales du site.
    for (const adresse of ['/', '/espaces', '/entrainement', '/abonnement', '/apprendre', '/compte/inscription']) {
      await page.goto(localePath(langue, adresse));
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForLoadState('networkidle');
      expect(BOUTIQUE.exec(await page.getByRole('main').innerHTML()), adresse).toBeNull();
    }
    expect(ailleurs).toEqual([]);
    await contexte.close();
  });
}

test('un ancien lien de la boutique ne mène jamais à une autre boutique', () => {
  for (const [ancienne, page] of Object.entries(ADRESSES_BOUTIQUE)) {
    expect(page === null || PUBLIQUES.includes(page.split('?')[0]!), `${ancienne} vers ${page}`).toBe(true);
  }
});
