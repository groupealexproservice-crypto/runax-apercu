import { expect, test, type Locator, type Page } from '@playwright/test';
import { defautsAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre, ouvrirPlus } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Menu des membres : cinq espaces, présents aussi sur les pages ouvertes à tous (communauté, clubs, challenges) quand la
 * personne est connectée. Un visiteur garde la page publique. En français et en anglais, de 320 à 1280 px : le projet
 * téléphone tient les deux petites largeurs, le projet ordinateur les deux grandes.
 */

const SERVEUR_BILINGUE = `http://localhost:${PORT_LANGUES_E2E}`;
const LARGEURS: Record<string, number[]> = { mobile: [320, 390], chromium: [768, 1280] };
const PAGES_OUVERTES = ['/communaute', '/clubs', '/challenges', '/espaces/camps'];
const LANGUES = [
  {
    prefixe: '',
    locale: 'fr-CA',
    menu: 'Mon espace',
    plus: 'Plus',
    fermer: 'Fermer',
    groupes: ['Profil', 'Outils', 'Équipe', 'Réglages'],
    espaces: ['Aujourd’hui', 'Plan', 'Activités', 'Analyse', 'Communauté'],
  },
  {
    prefixe: '/en',
    locale: 'en-CA',
    menu: 'My space',
    plus: 'More',
    fermer: 'Close',
    groupes: ['Profile', 'Tools', 'Team', 'Settings'],
    espaces: ['Today', 'Training', 'Activities', 'Insights', 'Community'],
  },
];
const ADRESSES = ['/mon-espace', '/mon-espace/plans', '/mon-espace/sorties', '/mon-espace/performance', '/communaute'];

const menuDe = (page: Page, nom: string): Locator => page.getByRole('navigation', { name: nom, exact: true });

/** Les cinq espaces se voient en entier, dans l'écran, assez grands pour le doigt ; la page ne défile pas de côté. */
async function defautsDesEspaces(page: Page, largeur: number): Promise<string[]> {
  await page.setViewportSize({ width: largeur, height: 800 });
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate((largeur) => {
    const defauts: string[] = [];
    if (document.documentElement.scrollWidth > largeur) defauts.push('la page défile de côté');
    const espaces = [...document.querySelectorAll('.menu-espace > ul a')];
    if (espaces.length !== 5) defauts.push(`${espaces.length} espaces`);
    // Sur téléphone, le bouton « Plus » tient sur la même ligne, avec les mêmes mesures.
    const plus = document.querySelector('.menu-espace__plus button');
    if (plus?.checkVisibility()) espaces.push(plus);
    if (largeur <= 860 && new Set(espaces.map((espace) => espace.getBoundingClientRect().top)).size !== 1) {
      defauts.push('la barre passe sur deux lignes');
    }
    for (const espace of espaces) {
      const { left, right, top, bottom, width, height } = espace.getBoundingClientRect();
      const texte = document.createRange();
      texte.selectNodeContents(espace.lastChild!);
      const nom = `« ${(espace.textContent ?? '').trim()} »`;
      if (left < 0 || right > largeur || top < 0 || bottom > innerHeight) defauts.push(`${nom} sort de l’écran`);
      if (width < 44 || height < 44) defauts.push(`${nom} : ${Math.round(width)} × ${Math.round(height)} px`);
      if (espace.scrollWidth > espace.clientWidth) defauts.push(`${nom} coupé`);
      if (texte.getClientRects().length !== 1) defauts.push(`${nom} sur plusieurs lignes`);
    }
    return defauts.map((defaut) => `${largeur} px, ${defaut}`);
  }, largeur);
}

test('un visiteur garde les pages publiques, sans menu des membres', async ({ browser }, testInfo) => {
  const contexte = await browser.newContext({ ...testInfo.project.use, baseURL: SERVEUR_BILINGUE });
  try {
    const page = await contexte.newPage();
    for (const [rang, { prefixe, menu }] of LANGUES.entries()) {
      for (const chemin of PAGES_OUVERTES) {
        await page.goto(prefixe + chemin);
        if (rang === 0 && chemin === PAGES_OUVERTES[0]) await refuserTemoins(page);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(menuDe(page, menu), prefixe + chemin).toHaveCount(0);
      }
    }
  } finally {
    await contexte.close();
  }
});

test('connecté, les cinq espaces suivent la personne jusque dans la communauté, les clubs et les challenges', async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'espaces', { baseURL: SERVEUR_BILINGUE });
  try {
    for (const { prefixe, menu, espaces } of LANGUES) {
      for (const chemin of ['/mon-espace', ...PAGES_OUVERTES]) {
        await page.goto(prefixe + chemin);
        const onglets = menuDe(page, menu).locator('> ul a');
        await expect(onglets, prefixe + chemin).toHaveText(espaces);
        expect(await onglets.evaluateAll((liens) => liens.map((lien) => lien.getAttribute('href')))).toEqual(
          ADRESSES.map((adresse) => prefixe + adresse),
        );
        // Un seul espace en cours : la page elle-même, ou l'espace où elle est rangée.
        const enCours = onglets.and(page.locator('[aria-current]'));
        await expect(enCours).toHaveText([chemin === '/mon-espace' ? espaces[0]! : espaces[4]!]);
        await expect(enCours).toHaveAttribute(
          'aria-current',
          chemin === '/mon-espace' || chemin === '/communaute' ? 'page' : 'true',
        );
        const taille = page.viewportSize()!;
        for (const largeur of LARGEURS[testInfo.project.name] ?? []) {
          expect.soft(await defautsDesEspaces(page, largeur), prefixe + chemin).toEqual([]);
        }
        await page.setViewportSize(taille);
        await verifierAccessibilite(page);
      }
    }
    // Au clavier, sans souris : chaque arrêt se voit, et la barre des espaces ne recouvre rien.
    await page.goto('/communaute');
    expect(await defautsAuClavier(page)).toEqual([]);
  } finally {
    await contexte.close();
  }
});

test('« Plus » range les autres pages par usage, au doigt comme au clavier, et se referme avec la page suivante', async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const telephone = testInfo.project.name === 'mobile';
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'plus', { baseURL: SERVEUR_BILINGUE });
  try {
    for (const { prefixe, locale, menu, plus, fermer, groupes } of LANGUES) {
      await page.goto(`${prefixe}/mon-espace`);
      const bouton = menuDe(page, menu).getByRole('button', { name: plus, exact: true });
      await expect(bouton).toBeVisible({ visible: telephone });
      const ouvert = await ouvrirPlus(page);
      await expect(ouvert.locator('.menu-plus__titre')).toHaveText(groupes);
      // Chaque lien ouvre directement une page pour cette personne dans la langue du menu.
      const adresses = await ouvert
        .locator('a')
        .evaluateAll((liens) => liens.map((lien) => lien.getAttribute('href')!));
      expect(adresses.length).toBeGreaterThan(20);
      for (const adresse of adresses) {
        expect(adresse.startsWith('/en/'), adresse).toBe(locale === 'en-CA');
        const reponse = await contexte.request.get(adresse, { maxRedirects: 0 });
        expect(reponse.status(), adresse).toBe(200);
        const langue = (await reponse.text()).match(/<html\b[^>]*\blang="([^"]+)"/)?.[1];
        expect(langue, adresse).toBe(locale);
        await reponse.dispose();
      }
      await verifierAccessibilite(page);
      if (telephone) {
        // Échap referme le volet et rend la main au bouton ; le bouton de fermeture aussi.
        await page.keyboard.press('Escape');
        await expect(ouvert).toBeHidden();
        await expect(bouton).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(ouvert.getByRole('button', { name: fermer })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(ouvert).toBeHidden();
        // Un geste à côté du volet le referme.
        await bouton.click();
        await page.mouse.click(200, 20);
        await expect(ouvert).toBeHidden();
      }
      const suivante = (await ouvrirPlus(page)).locator(`a[href="${prefixe}/mon-espace/securite"]`);
      await suivante.click();
      await expect(page).toHaveURL(new RegExp(`${prefixe}/mon-espace/securite$`));
      if (telephone) {
        await expect(ouvert).toBeHidden();
        await expect(bouton).toHaveAttribute('aria-current', 'true');
      }
      await expect((await ouvrirPlus(page)).locator('a[aria-current="page"]')).toHaveAttribute(
        'href',
        `${prefixe}/mon-espace/securite`,
      );
    }
  } finally {
    await contexte.close();
  }
});

test('sans JavaScript, « Plus » mène à la sécurité du compte en français et en anglais', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'sans-js', { baseURL: SERVEUR_BILINGUE });
  const sansScript = await browser.newContext({
    ...testInfo.project.use,
    baseURL: SERVEUR_BILINGUE,
    javaScriptEnabled: false,
    storageState: await contexte.storageState(),
  });
  try {
    await page.close();
    const lecture = await sansScript.newPage();
    for (const { prefixe, locale } of LANGUES) {
      const destination = `${prefixe}/mon-espace/securite`;
      await lecture.goto(`${prefixe}/mon-espace`);
      await expect(lecture.locator('.menu-espace__plus')).toBeHidden();
      // Dans la colonne de gauche sur ordinateur, en bas de page sur téléphone.
      const menu = lecture.locator('.menu-plus, .plus-sans-script');
      await menu.locator(`a[href="${destination}"]:visible`).click();
      await expect(lecture).toHaveURL(new URL(destination, SERVEUR_BILINGUE).href);
      await expect(lecture.locator('html')).toHaveAttribute('lang', locale);
    }
  } finally {
    await sansScript.close();
    await contexte.close();
  }
});
