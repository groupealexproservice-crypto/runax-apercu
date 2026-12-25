import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { dateDuJour, ajouterJoursIso } from '../../lib/domain/validation';
import { allerAuClavier, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Récap de course d'un membre fictif, du journal vide à l'image gardée. Les dates suivent le jour du test : le mois en
 * cours, et une sortie 40 jours plus tôt.
 */
const AUJOURDHUI = dateDuJour(new Date());
const MOIS = AUJOURDHUI.slice(0, 7);

async function ajouterSortie(page: Page, date: string, distance: string, duree: string): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date de la sortie').fill(date);
  await page.getByLabel('Distance (km)').fill(distance);
  await page.getByLabel('Durée').fill(duree);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
  return page.url();
}

/** Largeur et hauteur écrites dans l'en-tête d'un PNG. */
const tailleDuPng = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

test('le récap suit le journal, se lit page par page, et son image se garde sans rien envoyer', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(240_000);
  const { contexte, page, pseudo } = await ouvrirMembre(browser, testInfo, 'recap');

  await test.step('journal vide : la liste dit comment commencer', async () => {
    await page.goto('/mon-espace/recap');
    await expect(page.getByText('Aucune course dans votre journal.')).toBeVisible();
    await verifierAccessibilite(page);
    await page.goto(`/mon-espace/recap/${MOIS}`);
    await expect(page.getByText(/^Aucune course en/)).toBeVisible();
    await verifierAccessibilite(page);
  });

  await test.step('deux sorties, et le tableau de bord propose le récap', async () => {
    await ajouterSortie(page, ajouterJoursIso(AUJOURDHUI, -40), '5', '30:00');
    const sortie = await ajouterSortie(page, AUJOURDHUI, '10,2', '1:02:30');
    await page.goto('/mon-espace');
    await page.getByRole('link', { name: 'Ouvrir le récap' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'En tout' })).toBeVisible();
    // La première semaine du mois, le tableau de bord propose encore le mois passé.
    await page.goto(`/mon-espace/recap/${MOIS}`);
    await expect(page.getByText(/^10,2\skm$/)).toBeVisible();
    // Une correction du journal change le récap.
    await page.goto(`${sortie}/modifier`);
    await page.getByLabel('Distance (km)').fill('12');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page).toHaveURL(sortie);
    await page.goto(`/mon-espace/recap/${MOIS}`);
    await expect(page.getByText(/^12\skm$/)).toBeVisible();
    await verifierAccessibilite(page);
  });

  await test.step('chaque page se lit, dans son cadre, et « Suivant » garde son côté', async () => {
    const suivant = page.getByRole('link', { name: 'Suivant' });
    const bordDroit = async () => {
      const place = await suivant.boundingBox();
      return place && Math.round(place.x + place.width);
    };
    const depart = await bordDroit();
    for (const titre of ['Vos jours', 'Semaine par semaine', /^À côté de/, 'Votre image']) {
      // La première fois sans souris.
      if (titre === 'Vos jours') {
        await allerAuClavier(page, suivant);
        await page.keyboard.press('Enter');
      } else {
        expect(await bordDroit()).toBe(depart);
        await suivant.click();
      }
      await expect(page.getByRole('heading', { level: 2, name: titre })).toBeVisible();
      const cadre = await page.locator('.recap__page').boundingBox();
      expect(cadre && cadre.x + cadre.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
      await verifierAccessibilite(page);
      if (titre !== 'Semaine par semaine') continue;
      const lignesDeDepart = await page
        .locator('.recap__barre')
        .evaluateAll((barres) => barres.map((barre) => Math.round(barre.getBoundingClientRect().left)));
      expect(new Set(lignesDeDepart).size).toBe(1);
    }
    await expect(suivant).toHaveCount(0);
  });

  await test.step('l’image ne montre que ce qui est coché, et rien ne part au serveur', async () => {
    const envois: string[] = [];
    page.on('request', (requete) => {
      if (requete.method() !== 'GET') envois.push(`${requete.method()} ${requete.url()}`);
    });
    const apercu = page.getByRole('img', { name: /^Aperçu de l’image\./ });
    await expect(apercu).toHaveAccessibleName(/12\skm\. 1 sortie de course à pied\./);
    await expect(apercu).not.toHaveAccessibleName(new RegExp(pseudo));
    const garder = async () => {
      const attendu = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Télécharger l’image' }).click();
      const telecharge = await attendu;
      expect(telecharge.suggestedFilename()).toBe(`recap-${MOIS}.png`);
      return readFile(await telecharge.path());
    };
    const simple = await garder();
    expect(tailleDuPng(simple)).toEqual([1080, 1920]);
    await page.getByRole('checkbox', { name: 'Votre pseudo' }).check();
    await expect(apercu).toHaveAccessibleName(new RegExp(`@${pseudo}\\.`));
    const signee = await garder();
    expect(tailleDuPng(signee)).toEqual([1080, 1920]);
    expect(signee.equals(simple)).toBe(false);
    for (const nom of ['Kilomètres', 'Nombre de sorties', 'Semaine par semaine', 'Votre pseudo']) {
      await page.getByRole('checkbox', { name: nom }).uncheck();
    }
    await expect(apercu).not.toHaveAccessibleName(/km|sortie|@/);
    // Moins de contenu, moins d'octets : le dessin suit les cases.
    expect((await garder()).length).toBeLessThan(simple.length);
    expect(envois).toEqual([]);
  });

  await test.step('la liste, l’année, et l’API de la personne seule', async () => {
    await page.getByRole('link', { name: 'Tous vos récaps' }).click();
    await verifierAccessibilite(page);
    await page.getByRole('link', { name: `Année ${AUJOURDHUI.slice(0, 4)}` }).click();
    await page.getByRole('link', { name: 'Suivant' }).click();
    await verifierAccessibilite(page);
    const lu = await page.request.get(`/api/recaps/${MOIS}`);
    expect(await lu.json()).toMatchObject({ recap: { totaux: { sorties: 1, metres: 12_000 } } });
    const inconnu = await browser.newContext({ ...testInfo.project.use });
    expect((await inconnu.request.get(`/api/recaps/${MOIS}`)).status()).toBe(401);
    await inconnu.close();
  });
  await contexte.close();
});

test('en anglais, le récap et son image se lisent en anglais', async ({ browser }, testInfo) => {
  test.skip(process.env.RUNAX_STOCKAGE !== 'postgres', 'Le serveur bilingue a ses propres données avec les fichiers.');
  testInfo.setTimeout(120_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'recap-en');
  await ajouterSortie(page, AUJOURDHUI, '7,5', '45:00');
  const anglais = `http://localhost:${PORT_LANGUES_E2E}/en/mon-espace/recap/${MOIS}`;
  await page.goto(anglais);
  await expect(page.getByRole('heading', { level: 2, name: 'In total' })).toBeVisible();
  await expect(page.getByText('7.5 km', { exact: true })).toBeVisible();
  await verifierAccessibilite(page);
  await page.goto(`${anglais}?page=5`);
  await expect(page.getByRole('img', { name: /^Image preview\. .*7\.5 km\. 1 run\./ })).toBeVisible();
  await verifierAccessibilite(page);
  await contexte.close();
});
