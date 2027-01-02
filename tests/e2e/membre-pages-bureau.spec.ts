import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { textesCalendrier } from '../../lib/i18n/textes/calendrier';
import { textesCarriere } from '../../lib/i18n/textes/carriere';
import { textesConfidentialite } from '../../lib/i18n/textes/confidentialite';
import { textesEquipement } from '../../lib/i18n/textes/equipement';
import { textesEspace } from '../../lib/i18n/textes/espace';
import { textesMesPlans } from '../../lib/i18n/textes/mes-plans';
import { textesReglages } from '../../lib/i18n/textes/reglages';
import { verifierAccessibilite } from './controles';
import { confirmerAdresseMembre, ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
const CAPTURES = process.env.RUNAX_CAPTURES_DIR ?? '/opt/cursor/artifacts/design-ordinateur';

const PAGES_MEMBRE = [
  { chemin: '/mon-espace/profil', titre: (langue: 'fr' | 'en') => textesReglages[langue].profil.titre },
  { chemin: '/mon-espace/confidentialite', titre: (langue: 'fr' | 'en') => textesConfidentialite[langue].page.titre },
  { chemin: '/mon-espace/equipement', titre: (langue: 'fr' | 'en') => textesEquipement[langue].titre },
  { chemin: '/mon-espace/carriere', titre: (langue: 'fr' | 'en') => textesCarriere[langue].titre },
  { chemin: '/mon-espace/calendrier', titre: (langue: 'fr' | 'en') => textesCalendrier[langue].titre },
  { chemin: '/mon-espace/sorties', titre: (langue: 'fr' | 'en') => textesEspace[langue].journal.titre },
  { chemin: '/mon-espace/sorties/nouvelle', titre: (langue: 'fr' | 'en') => textesEspace[langue].nouvelle.titre },
  { chemin: '/mon-espace/plans', titre: (langue: 'fr' | 'en') => textesMesPlans[langue].liste.titre },
] as const;

async function sansDebordement(page: Page, largeur: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur + 1);
}

async function capturer(page: Page, nom: string) {
  mkdirSync(CAPTURES, { recursive: true });
  await page.screenshot({ path: `${CAPTURES}/${nom}.png`, animations: 'disabled', fullPage: true });
}

test.use({ baseURL: SERVEUR });

for (const langue of ['fr', 'en'] as const) {
  test(`pages membre ${langue} : rendu ordinateur et téléphone, états vides honnêtes`, async ({ browser }, info) => {
    test.setTimeout(180_000);
    const anglais = langue === 'en';
    const prefixe = anglais ? '/en' : '';
    const { contexte, page } = await ouvrirMembre(browser, info, `bur-${langue}`, {
      baseURL: SERVEUR,
      locale: anglais ? 'en-CA' : 'fr-CA',
    });
    try {
      if (anglais) {
        await page.goto('/en/mon-espace');
        await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      }

      for (const pageCible of PAGES_MEMBRE) {
        await page.goto(prefixe + pageCible.chemin);
        await expect(page.locator('html')).toHaveAttribute('lang', anglais ? 'en-CA' : 'fr-CA');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(pageCible.titre(langue));
        await expect(page.locator('nav.menu-espace')).toBeVisible();

        const bureau = info.project.name !== 'mobile';
        const largeur = bureau ? 1440 : 390;
        await page.setViewportSize({ width: largeur, height: bureau ? 1024 : 844 });
        await page.evaluate(() => document.fonts.ready);
        await sansDebordement(page, largeur);

        if (bureau) {
          const menu = page.locator('nav.menu-espace');
          const rail = (await menu.boundingBox())!;
          const titre = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
          expect(rail.x + rail.width).toBeLessThan(titre.x);
        }

        await verifierAccessibilite(page);
        await capturer(page, `${pageCible.chemin.replaceAll('/', '-').slice(1)}-${langue}-${largeur}`);
      }

      await page.goto(prefixe + '/mon-espace/profil');
      await expect(page.getByText(textesReglages[langue].profil.aucunBloque)).toBeVisible();

      await page.goto(prefixe + '/mon-espace/equipement');
      await expect(page.getByText(textesEquipement[langue].vide)).toBeVisible();

      await page.goto(prefixe + '/mon-espace/carriere');
      await expect(page.getByText(textesCarriere[langue].vide.texte)).toBeVisible();
      await expect(page.locator('a[href$="/mon-espace/carriere/document"]')).toHaveCount(0);

      await page.goto(prefixe + '/mon-espace/calendrier');
      await expect(page.getByText(textesCalendrier[langue].vide)).toBeVisible();

      await page.goto(prefixe + '/mon-espace/sorties');
      await expect(page.getByText(textesEspace[langue].journal.vide.split(/(?<=[.!?])\s+/)[0]!)).toBeVisible();

      await page.goto(prefixe + '/mon-espace/plans');
      await expect(page.getByText(textesMesPlans[langue].liste.aucun.split(/(?<=[.!?])\s+/)[0]!)).toBeVisible();

      if (info.project.name !== 'mobile') {
        await page.setViewportSize({ width: 1440, height: 1024 });
        await page.goto(prefixe + '/mon-espace/profil');
        const formulaire = (await page.locator('.profil-bureau .form, .profil-bureau form').first().boundingBox())!;
        const cote = (await page.locator('.profil-bureau__cote').boundingBox())!;
        expect(formulaire.x + formulaire.width).toBeLessThan(cote.x + 1);

        await page.goto(prefixe + '/mon-espace/calendrier');
        const jours = (await page.locator('.calendrier-bureau__jours').boundingBox())!;
        const aside = (await page.locator('.calendrier-bureau__cote').boundingBox())!;
        expect(jours.x + jours.width).toBeLessThan(aside.x + 1);
      }
    } finally {
      await contexte.close();
    }
  });
}

test('administration : pilotage ordinateur et téléphone, rail membre, tableau sans débordement d’écran', async ({
  browser,
}, info) => {
  test.setTimeout(180_000);
  const adresse = `admin-bureau-${info.project.name}-r${info.retry}@example.test`;
  const { contexte, page, pseudo } = await ouvrirMembre(browser, info, 'bur-adm', { baseURL: SERVEUR }, adresse);
  try {
    await confirmerAdresseMembre(page, pseudo, adresse);
    const bureau = info.project.name !== 'mobile';
    const largeur = bureau ? 1440 : 390;
    await page.setViewportSize({ width: largeur, height: bureau ? 1024 : 844 });

    for (const chemin of [
      '/administration',
      '/administration/indicateurs',
      '/administration/challenges',
      '/administration/comptes',
      '/administration/coachs',
    ]) {
      await page.goto(chemin);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.locator('nav.menu-espace')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await sansDebordement(page, largeur);
      await verifierAccessibilite(page);
      await capturer(page, `${chemin.replaceAll('/', '-').slice(1)}-fr-${largeur}`);
    }

    await page.goto('/administration');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pilotage');
    await expect(page.getByText(/paiement Stripe du coaching est coupé/)).toBeVisible();
    await expect(page.getByText(/Aucun revenu n’est inventé/)).toBeVisible();
  } finally {
    await contexte.close();
  }
});
