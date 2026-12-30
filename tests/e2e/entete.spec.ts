import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { creerStockageJson } from '../../lib/serveur/depots/json';
import { creerPoolPostgres, creerStockagePostgres } from '../../lib/serveur/depots/postgres';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { creerMagasin } from '../../lib/serveur/stockage';
import { usagerDeTest } from '../partages/stockages';
import { refuserTemoins } from './controles';
import { pseudoDeTest } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * En-tête à toutes les largeurs. Les autres parcours ne regardent que 1280 px, un téléphone et 320 px : un en-tête trop
 * large ailleurs leur échappe. Le serveur bilingue est le cas le plus serré : son sélecteur de langue a deux entrées.
 */

const SERVEUR_BILINGUE = `http://localhost:${PORT_LANGUES_E2E}`;

/** De part et d'autre de chaque changement de mise en page (app/styles/layout.css), et les écrans courants. */
const LARGEURS = {
  ordinateur: [1024, 1259, 1260, 1280, 1343, 1344, 1360, 1366, 1440, 1536, 1680, 1920],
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

/** Une vraie session du serveur bilingue, indépendante du délai du formulaire d’inscription. */
async function preparerSessionMembre(): Promise<string> {
  const postgres = process.env.RUNAX_STOCKAGE?.trim() === 'postgres';
  const url = process.env.RUNAX_DATABASE_URL;
  // Le global setup limite cette URL à une base locale de test avant l’exécution des parcours.
  if (postgres && !url) throw new Error('Base PostgreSQL locale du parcours absente.');
  const stockage =
    postgres && url
      ? creerStockagePostgres(creerPoolPostgres(url, { nomApplication: 'runax-e2e-entete' }))
      : creerStockageJson(creerMagasin('.donnees-e2e/langues'));
  const maintenant = new Date();
  const membre = usagerDeTest(randomUUID(), pseudoDeTest('entete'), maintenant.toISOString());
  const jeton = nouveauJeton();
  try {
    await stockage.transaction(async (depots) => {
      await depots.usagers.inserer({ ...membre, politiqueVersion: POLITIQUE_VERSION, courrielVerifieLe: null });
      await depots.sessions.inserer({
        empreinte: empreinteJeton(jeton),
        usagerId: membre.id,
        creeLe: maintenant.toISOString(),
        expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
      });
    });
    return jeton;
  } finally {
    await stockage.fermer();
  }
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
  const jeton = await preparerSessionMembre();
  const contexte = await browser.newContext({ ...testInfo.project.use, baseURL: SERVEUR_BILINGUE });
  try {
    await contexte.addCookies([
      { name: NOM_COOKIE, value: jeton, url: SERVEUR_BILINGUE, httpOnly: true, sameSite: 'Lax' },
    ]);
    const page = await contexte.newPage();
    expect((await page.goto('/mon-espace'))?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/mon-espace$/);
    await page.goto('/outils');
    await expect(page.locator('.hdr__act .hdr__form')).toHaveCount(1);
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
    await page.goto('/en/outils');
    await expect(page.locator('.hdr__act .hdr__form')).toHaveCount(1);
    expect(await defautsEnTete(page, largeursDe(testInfo.project.name))).toEqual([]);
  } finally {
    await contexte.close();
  }
});
