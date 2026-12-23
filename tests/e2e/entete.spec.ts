import { expect, test, type Page } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * En-tête à toutes les largeurs. Les autres parcours ne regardent que 1280 px, un téléphone et 320 px : un en-tête trop
 * large ailleurs leur échappe. Le serveur bilingue est le cas le plus serré : son sélecteur de langue a deux entrées.
 */

const SERVEUR_BILINGUE = `http://localhost:${PORT_LANGUES_E2E}`;

/** De part et d'autre de chaque changement de mise en page (app/styles/layout.css), et les écrans courants. */
const LARGEURS = {
  ordinateur: [1024, 1239, 1240, 1280, 1320, 1321, 1359, 1360, 1366, 1439, 1440, 1479, 1480, 1536, 1680, 1920],
  telephone: [320, 360, 390, 430, 560, 561, 640, 760, 761, 900],
};

/** Écart minimal, en pixels, entre deux éléments voisins. */
const ECART_MINIMAL = 8;

/**
 * Place qui doit rester libre sur la ligne, en plus des écarts prévus. Selon le système, les mêmes lettres sont un peu
 * plus larges : un en-tête qui tient ici à 1 px près déborde ailleurs.
 */
const RESERVE_MINIMALE = 12;

/** Éléments de l'en-tête qui sortent des marges, touchent leur voisin ou passent sur deux lignes, à chaque largeur. */
async function defautsEnTete(page: Page, largeurs: number[]): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  const defauts: string[] = [];
  for (const largeur of largeurs) {
    await page.setViewportSize({ width: largeur, height: 800 });
    const lus = await page.evaluate(
      ([minimum, reserve]) => {
        const trouves: string[] = [];
        const cadre = document.querySelector('.hdr__in');
        if (!cadre) return ['en-tête absent'];
        const { columnGap, paddingLeft, paddingRight } = getComputedStyle(cadre);
        const bord = cadre.getBoundingClientRect();
        const elements = [...cadre.querySelectorAll('.hdr__logo, .hdr__nav > a, .hdr__act > *')].filter(
          (element) => element.checkVisibility() && element.getBoundingClientRect().width > 0,
        );
        const nom = (element: Element) =>
          `« ${element.getAttribute('aria-label') ?? (element.textContent ?? '').replace(/\s+/g, ' ').trim()} »`;
        let fin = bord.left + Number.parseFloat(paddingLeft) - minimum;
        elements.forEach((element, rang) => {
          const place = element.getBoundingClientRect();
          if (place.left - fin < minimum - 0.5) {
            const voisin = rang === 0 ? 'la marge de gauche' : nom(elements[rang - 1]!);
            trouves.push(`${nom(element)} à ${Math.round(place.left - fin)} px de ${voisin}`);
          }
          const texte = document.createRange();
          texte.selectNodeContents(element);
          const lignes = [...texte.getClientRects()].filter(({ width, height }) => width > 1 && height > 1);
          const haut = Math.min(...lignes.map(({ top }) => top));
          if (element.matches('a:not(.hdr__logo), .lang-sw') && lignes.some(({ top }) => top > haut + 14)) {
            trouves.push(`${nom(element)} sur deux lignes`);
          }
          fin = place.right;
        });
        const reste = bord.right - Number.parseFloat(paddingRight) - fin;
        if (reste < -0.5)
          trouves.push(`${nom(elements.at(-1)!)} sort de la marge de droite de ${Math.round(-reste)} px`);
        const actions = cadre.querySelector('.hdr__act')!.getBoundingClientRect();
        const precedent = elements
          .filter((element) => !element.closest('.hdr__act'))
          .at(-1)!
          .getBoundingClientRect();
        const libre = Math.min(actions.left - precedent.right - Number.parseFloat(columnGap), reste + reserve);
        if (libre < reserve) trouves.push(`il ne reste que ${Math.round(libre)} px de libre sur la ligne`);
        return trouves;
      },
      [ECART_MINIMAL, RESERVE_MINIMALE] as const,
    );
    defauts.push(...lus.map((defaut) => `${largeur} px : ${defaut}`));
  }
  return defauts;
}

function largeursDe(projet: string): number[] {
  return projet === 'mobile' ? LARGEURS.telephone : LARGEURS.ordinateur;
}

test('visiteur : l’en-tête tient sur une ligne à toutes les largeurs, dans les deux langues', async ({
  browser,
}, testInfo) => {
  const contexte = await browser.newContext({ ...testInfo.project.use, baseURL: SERVEUR_BILINGUE });
  const page = await contexte.newPage();
  try {
    await page.goto('/outils');
    await refuserTemoins(page);
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
    await page.goto('/en/outils');
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
  } finally {
    await contexte.close();
  }
});

test('membre connecté : l’en-tête tient sur une ligne à toutes les largeurs, dans les deux langues', async ({
  browser,
}, testInfo) => {
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'entete', { baseURL: SERVEUR_BILINGUE });
  try {
    await page.goto('/outils');
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
    await page.goto('/en/outils');
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
  } finally {
    await contexte.close();
  }
});
