import { expect, test, type Locator, type Page } from '@playwright/test';
import { defautsAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Menu des membres : cinq espaces, présents aussi sur les pages ouvertes à tous (communauté, clubs, challenges) quand la
 * personne est connectée. Un visiteur garde la page publique. En français et en anglais, de 320 à 1280 px : le projet
 * téléphone tient les deux petites largeurs, le projet ordinateur les deux grandes.
 */

const SERVEUR_BILINGUE = `http://localhost:${PORT_LANGUES_E2E}`;
const LARGEURS: Record<string, number[]> = { mobile: [320, 390], chromium: [768, 1280] };
const PAGES_OUVERTES = ['/communaute', '/clubs', '/challenges'];
const LANGUES = [
  {
    prefixe: '',
    menu: 'Mon espace',
    espaces: ['Aujourd’hui', 'Plan', 'Activités', 'Analyse', 'Communauté'],
  },
  {
    prefixe: '/en',
    menu: 'My space',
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
    for (const espace of espaces) {
      const { left, right, top, bottom, width, height } = espace.getBoundingClientRect();
      const nom = `« ${(espace.textContent ?? '').trim()} »`;
      if (left < 0 || right > largeur || top < 0 || bottom > innerHeight) defauts.push(`${nom} sort de l’écran`);
      if (width < 44 || height < 44) defauts.push(`${nom} : ${Math.round(width)} × ${Math.round(height)} px`);
      if (espace.scrollWidth > espace.clientWidth) defauts.push(`${nom} coupé`);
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
