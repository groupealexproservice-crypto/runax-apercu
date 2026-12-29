import { expect, test } from '@playwright/test';
import { MARQUE } from '../../lib/ecosysteme/marque';
import { intlLocale, localePath, locales, type Locale } from '../../lib/i18n/locales';
import { pageTraduite } from '../../lib/i18n/pages';
import { sitePages } from '../../lib/navigation';
import { estHorsIndex } from '../../lib/seo';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Ce qu'un moteur de recherche ou une messagerie lit de chaque page publique, en français et en anglais : l'en-tête reçu du
 * serveur, sans lancer de script. Une règle par essai. Le site d'essai garde le réglage livré : indexation fermée.
 */
const SITE = `http://localhost:${PORT_LANGUES_E2E}`;
const ROBOT = { 'user-agent': 'Twitterbot/1.0' };
const PUBLIQUES = [...new Set(sitePages.map(({ href }) => href))].filter((page) => !estHorsIndex(page));
const VERSIONS = PUBLIQUES.flatMap((page) =>
  locales.filter((langue) => pageTraduite(langue, page)).map((langue) => ({ page, langue })),
);

interface EnTete {
  page: string;
  langue: Locale;
  adresse: string;
  /** Balises `meta` de l'en-tête, par nom ou propriété. */
  metas: Map<string, string[]>;
  titres: string[];
  canoniques: string[];
  versions: Record<string, string>;
  donnees: string[];
}

const enClair = (texte: string) =>
  texte
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

const attribut = (balise: string, nom: string) =>
  enClair(new RegExp(`\\b${nom}="([^"]*)"`, 'i').exec(balise)?.[1] ?? '');

let entetes: EnTete[] = [];
let origine = '';

// Les pages sont lues une fois pour tous les essais, qui restent donc dans le même exécuteur.
test.describe.configure({ mode: 'default' });
test.beforeAll(async ({ playwright }, testInfo) => {
  if (testInfo.project.name !== 'chromium') return;
  const requete = await playwright.request.newContext({ baseURL: SITE, extraHTTPHeaders: ROBOT });
  entetes = [];
  for (const { page, langue } of VERSIONS) {
    const adresse = localePath(langue, page);
    const reponse = await requete.get(adresse);
    expect(reponse.status(), adresse).toBe(200);
    const html = await reponse.text();
    const tete = html.slice(0, html.indexOf('</head>'));
    const metas: EnTete['metas'] = new Map();
    for (const [balise] of tete.matchAll(/<meta\b[^>]*>/g)) {
      const nom = attribut(balise, 'name') || attribut(balise, 'property');
      metas.set(nom, [...(metas.get(nom) ?? []), attribut(balise, 'content')]);
    }
    const liens = [...tete.matchAll(/<link\b[^>]*>/g)].map(([balise]) => balise);
    entetes.push({
      page,
      langue,
      adresse,
      metas,
      titres: [...tete.matchAll(/<title>([^<]*)<\/title>/g)].map(([, titre = '']) => enClair(titre)),
      canoniques: liens.filter((l) => attribut(l, 'rel') === 'canonical').map((l) => attribut(l, 'href')),
      versions: Object.fromEntries(
        liens.filter((l) => attribut(l, 'hrefLang')).map((l) => [attribut(l, 'hrefLang'), attribut(l, 'href')]),
      ),
      donnees: [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([^<]*)<\/script>/g)].map(
        ([, texte = '']) => texte,
      ),
    });
  }
  origine = new URL(entetes[0]?.canoniques[0] ?? 'http://absente').origin;
  await requete.dispose();
});
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'un en-tête ne dépend pas de la taille de l’écran');
});

/** Adresse publique d'une page : l'accueil est à la racine, avec ou sans barre finale. */
const publique = (chemin: string) => new URL(chemin, origine).href;

/** Valeurs portées par plusieurs pages d'une même langue. */
function enDouble(valeur: (entete: EnTete) => string): string[] {
  const vues = new Map<string, string[]>();
  for (const entete of entetes) {
    const cle = `${entete.langue} « ${valeur(entete)} »`;
    vues.set(cle, [...(vues.get(cle) ?? []), entete.adresse]);
  }
  return [...vues].filter(([, pages]) => pages.length > 1).map(([cle, pages]) => `${cle} : ${pages.join(', ')}`);
}

test('chaque page a un titre à elle, qui porte le nom une seule fois', () => {
  expect(entetes.length).toBeGreaterThan(80);
  expect(
    entetes
      .filter(({ titres }) => titres.length !== 1 || titres[0]?.split(MARQUE).length !== 2)
      .map(({ adresse, titres }) => `${adresse} : ${titres.join(' | ')}`),
  ).toEqual([]);
  expect(enDouble(({ titres }) => titres[0] ?? '')).toEqual([]);
});

test('chaque page a une description à elle, une seule, qui en dit plus que son titre', () => {
  const descriptions = (entete: EnTete) => entete.metas.get('description') ?? [];
  expect(
    entetes
      .filter((entete) => descriptions(entete).length !== 1 || (descriptions(entete)[0] ?? '').length < 30)
      .map((entete) => `${entete.adresse} : ${descriptions(entete).join(' | ')}`),
  ).toEqual([]);
  expect(enDouble((entete) => descriptions(entete)[0] ?? '')).toEqual([]);
});

test('l’adresse canonique est celle de la page, dans sa langue', () => {
  expect(entetes.filter(({ canoniques }) => canoniques.length !== 1).map(({ adresse }) => adresse)).toEqual([]);
  for (const { adresse, canoniques } of entetes) {
    expect(new URL(canoniques[0] ?? '').href, adresse).toBe(publique(adresse));
  }
});

test('une page traduite est liée à son autre langue, dans les deux sens ; une page seule n’a aucun lien', () => {
  for (const { page, adresse, versions } of entetes) {
    const langues = locales.filter((langue) => pageTraduite(langue, page));
    const attendues =
      langues.length < 2
        ? {}
        : {
            ...Object.fromEntries(langues.map((l) => [intlLocale[l], publique(localePath(l, page))])),
            'x-default': publique(page),
          };
    expect(
      Object.fromEntries(Object.entries(versions).map(([langue, lien]) => [langue, new URL(lien).href])),
      adresse,
    ).toEqual(attendues);
  }
});

test('une page partagée montre son titre, sa description et l’image au logo officiel, dans sa langue', async ({
  request,
}) => {
  for (const { adresse, langue, metas, titres } of entetes) {
    const lu = (nom: string) => metas.get(nom) ?? [];
    expect(lu('og:site_name'), adresse).toEqual([MARQUE]);
    expect(lu('og:locale'), adresse).toEqual([intlLocale[langue].replace('-', '_')]);
    expect(titres[0], adresse).toContain(lu('og:title')[0]);
    expect(lu('og:description'), adresse).toEqual(lu('description'));
    expect(lu('og:image'), adresse).toEqual([publique(`/partage.png?langue=${langue}`)]);
    expect(lu('og:image:alt')[0], adresse).toContain(MARQUE);
    expect(lu('twitter:card'), adresse).toEqual(['summary_large_image']);
  }
  for (const langue of locales) {
    const image = await request.get(`${SITE}/partage.png?langue=${langue}`);
    expect(image.headers()['content-type']).toBe('image/png');
    const octets = await image.body();
    expect([octets.readUInt32BE(16), octets.readUInt32BE(20)]).toEqual([1200, 630]);
  }
});

test('les données structurées se lisent, sur l’adresse publique, sans note, avis ni prix', () => {
  const blocs = entetes.flatMap(({ adresse, donnees }) => donnees.map((texte) => ({ adresse, texte })));
  expect(blocs.map(({ adresse }) => adresse)).toEqual(expect.arrayContaining(['/', '/en']));
  for (const { adresse, texte } of blocs) {
    const donnees = JSON.parse(texte) as Record<string, unknown>;
    expect(donnees['@context'], adresse).toBe('https://schema.org');
    expect(texte, adresse).toContain(MARQUE);
    expect(texte, adresse).not.toMatch(/aggregateRating|"review"|"rating"|"offers"|"price"/i);
    for (const [lien] of texte.matchAll(/https?:\/\/[^"]+/g)) {
      expect(['https://schema.org', origine], adresse).toContain(new URL(lien).origin);
    }
  }
});

test('indexation fermée : chaque page le dit, robots.txt interdit tout et le plan du site est vide', async ({
  request,
}) => {
  for (const { adresse, metas } of entetes) expect(metas.get('robots')?.join(), adresse).toMatch(/noindex, nofollow/);
  expect(await (await request.get(`${SITE}/robots.txt`)).text()).toMatch(/^User-Agent: \*\nDisallow: \/\s*$/);
  expect(await (await request.get(`${SITE}/sitemap.xml`)).text()).not.toContain('<loc>');
});
