import { expect, test, type Locator, type Page } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { noterSortie } from './gestes-athlete';
import { ouvrirMembre } from './membres';

/**
 * Les plus petits téléphones. verifierAccessibilite lit déjà chaque page à 320 px : rien de coupé, rien d'écrit l'un sur
 * l'autre. Ici, ce qui doit rester sur une ligne et se toucher du doigt : la barre des espaces et les quatre périodes
 * d'Analyse ; et, pour un compte neuf, la première action, visible sans faire défiler.
 */
const ECRANS_DES_MEMBRES = [
  '/mon-espace',
  '/mon-espace/plans',
  '/mon-espace/sorties',
  '/mon-espace/performance',
  '/mon-espace/zones',
  '/communaute',
];

/** Une rangée de cibles : une seule ligne, 44 px au moins, et un espace entre deux noms voisins. */
const defautsDeLaRangee = (cibles: Locator): Promise<string[]> =>
  cibles.evaluateAll((elements) => {
    const defauts: string[] = [];
    const rangee = elements.map((element) => {
      const nom = document.createRange();
      nom.selectNodeContents(element.lastChild ?? element);
      return {
        texte: element.textContent.trim(),
        cible: element.getBoundingClientRect(),
        nom: nom.getBoundingClientRect(),
      };
    });
    for (const [index, { texte, cible, nom }] of rangee.entries()) {
      const avant = rangee[index - 1];
      if (cible.width < 44 || cible.height < 44) defauts.push(`« ${texte} » : ${cible.width} × ${cible.height} px`);
      if (cible.left < 0 || cible.right > innerWidth) defauts.push(`« ${texte} » sort de l'écran`);
      if (avant && Math.abs(avant.cible.top - cible.top) > 1) defauts.push(`« ${texte} » passe à la ligne`);
      if (avant && nom.left - avant.nom.right < 2) defauts.push(`« ${avant.texte} » touche « ${texte} »`);
    }
    return defauts;
  });

const barre = (page: Page) => page.getByRole('navigation', { name: 'Mon espace', exact: true });

test('à 320 et 360 px, la barre des espaces et les périodes d’Analyse tiennent sur une ligne', async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Téléphone seulement.');
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'petit', { timezoneId: 'America/Montreal' });
  await noterSortie(page, { titre: 'Sortie facile', date: dateDuJour(new Date()), km: '5', duree: '30:00' });
  for (const largeur of [320, 360]) {
    await page.setViewportSize({ width: largeur, height: 640 });
    for (const adresse of ECRANS_DES_MEMBRES) {
      await test.step(`${adresse} à ${largeur} px`, async () => {
        await page.goto(adresse);
        const espaces = barre(page).locator('.menu-espace__espaces > li > :is(a, button)');
        await expect(espaces).toHaveCount(6);
        await expect.poll(() => defautsDeLaRangee(espaces)).toEqual([]);
      });
    }
    await page.goto('/mon-espace/performance');
    const periodes = page.getByRole('navigation', { name: 'Période', exact: true }).getByRole('link');
    await expect(periodes).toHaveCount(4);
    await expect.poll(() => defautsDeLaRangee(periodes)).toEqual([]);
  }
  await contexte.close();
});

test('un compte neuf voit sa première action sans faire défiler l’écran', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Téléphone seulement.');
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'neuf');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/mon-espace');
  const action = page.getByRole('main').getByRole('link', { name: 'Renseigner mon profil de coureur', exact: true });
  await expect(action).toBeVisible();
  // Ni sous la barre des espaces, ni sous le bouton de l'assistant : le doigt atteint les deux bouts du bouton.
  await expect
    .poll(() =>
      action.evaluate((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return [left + 12, right - 12].map((x) => element.contains(document.elementFromPoint(x, (top + bottom) / 2)));
      }),
    )
    .toEqual([true, true]);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await contexte.close();
});
