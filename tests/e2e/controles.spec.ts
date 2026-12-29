import { expect, test, type Page } from '@playwright/test';
import { CLE_THEME } from '../../lib/theme';
import {
  REGLES_DES_COULEURS,
  TOUTES_LES_REGLES,
  defautsAuClavier,
  lireViolations,
  lireViolationsAvecCadres,
  refuserTemoins,
  verifierAccessibilite,
} from './controles';

/**
 * Le contrôle appelé sur chaque écran (controles.ts) voit ce qu'il doit voir : un défaut de chaque sorte, posé sur une
 * page conforme, est refusé. Devenu aveugle, il laisserait passer tous les parcours au vert.
 */

/** Page conforme, courte, qui reçoit les défauts. */
const PAGE = '/contact';
const IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Un défaut : le code ajouté à la fin du contenu de la page, et ce que le contrôle doit en dire. */
const DEFAUTS: { nom: string; html: string; attendu: RegExp }[] = [
  {
    nom: 'image sans texte de remplacement',
    html: `<img src="${IMAGE}" width="40" height="40">`,
    attendu: /image-alt : /,
  },
  { nom: 'niveau de titre sauté', html: '<h6>Titre d’essai</h6>', attendu: /heading-order : / },
  {
    nom: 'contraste trop faible',
    html: '<p style="color: #777; background: #888">Texte d’essai</p>',
    attendu: /"color-contrast : /,
  },
  {
    nom: 'contraste trop faible dans l’autre thème seulement',
    html: '<p class="essai-theme-clair">Texte d’essai</p>',
    attendu: /thème clair, color-contrast : /,
  },
  {
    nom: 'bloc collé au précédent',
    html: '<p style="margin: 0">Premier bloc d’essai</p><p style="margin: 0">Second bloc d’essai</p>',
    attendu: /p « Premier bloc d’essai » puis p « Second bloc d’essai » : 0 px/,
  },
  {
    nom: 'texte coupé par le bord de l’écran',
    html: '<p style="margin-left: 85vw; white-space: nowrap">Un texte d’essai qui sort de l’écran sans défiler</p>',
    attendu: /« Un texte d’essai qui sort de l’écran sans défiler » coupé : de/,
  },
  {
    nom: 'textes écrits l’un sur l’autre',
    html: `<div style="position: relative; height: 4rem">
      <p style="position: absolute; inset: 0">Dessous d’essai</p>
      <p style="position: absolute; inset: 0">Dessus d’essai</p>
    </div>`,
    attendu: /« Dessous d’essai » et « Dessus d’essai » se chevauchent de/,
  },
  {
    nom: 'animation malgré le réglage « moins d’animations »',
    html: '<p class="essai-anime" style="animation: essai 3s infinite !important">Texte d’essai</p>',
    attendu: /bouge encore : p\.essai-anime/,
  },
  {
    nom: 'défaut à l’intérieur d’un cadre',
    html: `<iframe title="Cadre d’essai" srcdoc="<!doctype html><html lang='fr'><title>Essai</title><img src='${IMAGE}'>"></iframe>`,
    attendu: /image-alt : iframe img/,
  },
];

/** Ajoute ce code dans le dernier bloc du contenu, attend les cadres, et rend de quoi le retirer. */
async function poser(page: Page, html: string): Promise<() => Promise<void>> {
  await page.evaluate((html) => {
    const essai = document.createElement('div');
    essai.id = 'defaut-essai';
    essai.className = 'wrap';
    essai.style.marginTop = '3rem';
    essai.innerHTML = html;
    document.querySelector('main')!.append(essai);
    // Couleurs du thème clair seulement : lisibles dans le thème sombre, celui de la visite.
    const feuille = new CSSStyleSheet();
    feuille.replaceSync(`
      .essai-theme-clair { color: #fff; background: #111; }
      [data-theme='clair'] .essai-theme-clair { color: #ddd; background: #fff; }
    `);
    document.adoptedStyleSheets = [feuille];
  }, html);
  for (const cadre of page.frames()) await cadre.waitForLoadState();
  return () => page.evaluate(() => document.getElementById('defaut-essai')!.remove());
}

test.beforeEach(async ({ page }) => {
  // Le témoin est valide dans le thème sombre, fautif dans le clair : choisir le thème de visite explicitement,
  // même si le thème livré par défaut change. Le contrôle d'accessibilité doit voir le défaut dans l'autre thème.
  await page.addInitScript((cle) => localStorage.setItem(cle, 'sombre'), CLE_THEME);
  await page.goto(PAGE);
  // L'application doit être prête : en démarrant, elle retirerait ce qui a été ajouté à sa page.
  await refuserTemoins(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
});

test('le contrôle d’accessibilité accepte une page conforme et refuse un défaut de chaque sorte', async ({ page }) => {
  await verifierAccessibilite(page);
  for (const { nom, html, attendu } of DEFAUTS) {
    const retirer = await poser(page, html);
    await expect(verifierAccessibilite(page), nom).rejects.toThrow(attendu);
    await retirer();
  }
  // Les défauts retirés, la page est de nouveau conforme : aucun refus ne venait d'autre chose.
  await verifierAccessibilite(page);
});

test('le contrôle au clavier juge une zone plus haute que l’écran sur sa part visible, et refuse un arrêt caché ou sans cadre', async ({
  page,
}) => {
  const zone = (nom: string, style = '', dessus = '') =>
    `<div style="position: relative"><div tabindex="0" role="region" aria-label="${nom}" style="${style}">Texte d’essai</div>${dessus}</div>`;
  const voile = '<div style="position: absolute; inset: -1rem; background: #111"></div>';
  const essais = [
    { html: zone('Zone haute', 'height: 400vh'), attendus: [] },
    { html: zone('Zone couverte', 'height: 400vh', voile), attendus: [/« Zone couverte » : caché ou recouvert$/] },
    { html: zone('Zone sans cadre', 'outline: none !important'), attendus: [/« Zone sans cadre » : aucun cadre$/] },
    {
      html: zone('Zone hors écran', 'position: fixed; left: -300px; width: 200px'),
      attendus: [/« Zone hors écran » : caché ou recouvert$/],
    },
  ];
  for (const { html, attendus } of essais) {
    const retirer = await poser(page, html);
    expect(await defautsAuClavier(page)).toEqual(attendus.map((attendu) => expect.stringMatching(attendu)));
    await retirer();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  }
});

test('lue sur place ou par AxeBuilder, une page fautive a exactement les mêmes violations', async ({ page }) => {
  await poser(
    page,
    DEFAUTS.filter(({ html }) => !html.includes('iframe'))
      .map(({ html }) => html)
      .join('') + '<button></button><a href="#">ici</a><ul><p>hors liste</p></ul><input>',
  );
  for (const regles of [TOUTES_LES_REGLES, REGLES_DES_COULEURS]) {
    const surPlace = await lireViolations(page, regles);
    expect(surPlace).toEqual(await lireViolationsAvecCadres(page, regles));
    expect(surPlace.length).toBeGreaterThan(0);
  }
  expect((await lireViolations(page, TOUTES_LES_REGLES)).length).toBeGreaterThanOrEqual(5);
});
