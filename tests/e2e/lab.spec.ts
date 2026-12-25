import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Performance Lab d'un membre fictif, du journal vide au retrait de l'accord. Les dates suivent le jour du test : une
 * compétition il y a deux semaines, puis deux boucles faciles qui se ressemblent.
 */
const AUJOURDHUI = dateDuJour(new Date());
const ilYA = (jours: number) => ajouterJoursIso(AUJOURDHUI, -jours);
const LAB = '/mon-espace/lab';

interface Saisie {
  date: string;
  type: string;
  km: string;
  duree: string;
  effort: string;
  titre: string;
}

async function ajouterSortie(page: Page, { date, type, km, duree, effort, titre }: Saisie): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date de la sortie').fill(date);
  await page.getByLabel('Type de sortie').selectOption(type);
  await page.getByLabel('Terrain (facultatif)').selectOption('route');
  await page.getByLabel(/^Titre/).fill(titre);
  await page.getByLabel('Distance (km)').fill(km);
  await page.getByLabel('Durée').fill(duree);
  await page.getByLabel(/^Dénivelé/).fill('10');
  await page.getByLabel(/^Effort/).fill(effort);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
  return page.url();
}

async function telecharger(page: Page, nom: string): Promise<{ fichier: string; texte: string }> {
  const attendu = page.waitForEvent('download');
  await page.getByRole('link', { name: nom }).click();
  const telecharge = await attendu;
  return { fichier: telecharge.suggestedFilename(), texte: await readFile(await telecharge.path(), 'utf8') };
}

const ouvrirPage = (page: Page, nom: string) =>
  page.getByRole('navigation', { name: 'Pages du Performance Lab' }).getByRole('link', { name: nom }).click();

test('la page publique dit d’où vient chaque nombre, et mène à l’inscription', async ({ page }) => {
  await page.goto('/performance-lab');
  await refuserTemoins(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Un 10 km couru en 52 minutes')).toBeVisible();
  // L'exemple se lit aussi sans son dessin.
  const valeurs = page.locator('details', { hasText: 'Lire les valeurs du graphique' });
  await valeurs.locator('summary').click();
  await expect(valeurs.getByRole('listitem').filter({ hasText: /^10 km/ })).toContainText('52:00');
  await verifierAccessibilite(page);
  await page.getByRole('link', { name: 'Créer un compte' }).first().click();
  await expect(page).toHaveURL(/\/compte\/inscription/);
});

test('le Lab suit le journal, garde les mesures avec accord, compare, et fige un rapport', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(420_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'lab');
  let boucles: string[] = [];
  let rapport = '';

  await test.step('journal vide : chaque page dit comment commencer', async () => {
    await page.getByRole('link', { name: 'Ouvrir le Performance Lab' }).click();
    await expect(page).toHaveURL(new RegExp(`${LAB}$`));
    await expect(page.getByText(/^Votre Lab se remplit avec votre journal/)).toBeVisible();
    await verifierAccessibilite(page);
    for (const [nom, vide] of [
      ['Mesures', 'Aucun accord pour les mesures.'],
      ['Deux sorties', 'Il faut au moins deux sorties dans votre journal.'],
      ['Deux périodes', 'L’une des deux périodes n’a aucune séance.'],
      ['Rapports', 'Aucun rapport pour l’instant.'],
    ] as const) {
      await ouvrirPage(page, nom);
      await expect(page.getByText(vide)).toBeVisible();
      await verifierAccessibilite(page);
    }
  });

  await test.step('trois sorties : temps, fourchette, et rien d’inventé', async () => {
    const course = { type: 'course', km: '10', duree: '45:00', effort: '9', titre: 'Course d’essai' };
    await ajouterSortie(page, { ...course, date: ilYA(14) });
    const boucle = { type: 'facile', km: '8', effort: '4', titre: 'Boucle facile' };
    boucles = [
      await ajouterSortie(page, { ...boucle, date: ilYA(9), duree: '48:00' }),
      await ajouterSortie(page, { ...boucle, date: ilYA(2), duree: '47:00' }),
    ];
    await page.goto(LAB);
    const temps = page.getByRole('table', { name: /^Meilleur temps/ });
    await expect(temps.getByRole('row', { name: /^10 km/ })).toContainText('45:00');
    await expect(temps.getByRole('row', { name: /^Semi-marathon/ })).toContainText(/entre .* et /);
    await expect(page.getByText(/^Les estimations partent de votre meilleure performance récente/)).toContainText(
      '45:00',
    );
    // Le graphique se parcourt sans souris, et dit ce que montre chaque point.
    const point = page.locator('.graphe [tabindex="0"]').first();
    await allerAuClavier(page, point);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.graphe').first()).toContainText(/km/);
    await verifierAccessibilite(page);
  });

  await test.step('une mesure demande l’accord, se corrige sans perdre l’ancienne, et se télécharge', async () => {
    await ouvrirPage(page, 'Mesures');
    await page.getByRole('button', { name: 'Accepter et ouvrir mes mesures' }).click();
    const accord = page.getByLabel(/^J’accepte que/);
    await expect(accord).toHaveAttribute('aria-invalid', 'true');
    await accord.check();
    await page.getByRole('button', { name: 'Accepter et ouvrir mes mesures' }).click();
    await expect(page.getByText('Accord enregistré. Vous pouvez ajouter vos mesures.')).toBeVisible();

    const valeur = page.getByLabel('Valeur', { exact: true });
    await valeur.fill('500');
    await page.getByLabel('Note (facultatif)').fill('Fin de côte');
    await page.getByRole('button', { name: 'Ajouter la mesure' }).click();
    await expect(page.getByText(/^Indiquez une valeur entre 100 et 230\sbpm\.$/)).toBeVisible();
    // Un refus ne fait rien perdre de ce qui était écrit.
    await expect(valeur).toHaveValue('500');
    await expect(page.getByLabel('Note (facultatif)')).toHaveValue('Fin de côte');
    await valeur.fill('188');
    await page.getByRole('button', { name: 'Ajouter la mesure' }).click();
    await expect(page.getByText('Mesure ajoutée.')).toBeVisible();
    const fc = page.getByRole('region', { name: 'Fréquence cardiaque maximale' });
    await expect(fc).toContainText('188');

    await fc.getByText('Changer cette mesure').click();
    await fc.getByRole('link', { name: 'Corriger la mesure' }).click();
    // Le formulaire d'ajout porte les mêmes champs : la correction ne s'écrit qu'une fois sa page ouverte.
    await expect(page.getByRole('heading', { name: 'Corriger une mesure' })).toBeVisible();
    await page.getByLabel('Valeur', { exact: true }).fill('190');
    await page.getByRole('button', { name: 'Enregistrer la correction' }).click();
    await expect(page).toHaveURL(/avis=corrigee/);
    await expect(fc).toContainText('190');
    await fc.getByText('1 valeur corrigée ou retirée').click();
    await expect(fc).toContainText('188');
    await verifierAccessibilite(page);

    const { fichier, texte } = await telecharger(page, 'Télécharger l’historique (CSV)');
    expect(fichier).toMatch(/^performance-lab-mesures.*\.csv$/);
    expect(texte).toContain('Fréquence cardiaque maximale;190');
    expect(texte).toContain('Corrigée depuis');
  });

  await test.step('la météo d’une sortie sert à la comparer', async () => {
    for (const [adresse, degres] of [
      [boucles[0], '5'],
      [boucles[1], '-2'],
    ] as const) {
      await page.goto(adresse ?? '');
      await page.getByLabel('Température (°C)').fill(degres);
      await page.getByLabel('Vent').selectOption('nul');
      await page.getByRole('button', { name: 'Enregistrer les conditions' }).click();
      await expect(page.getByText('Conditions enregistrées.')).toBeVisible();
    }
    await verifierAccessibilite(page);
    await page.getByRole('link', { name: 'Comparer cette sortie à une autre' }).click();
    // La sortie qui ressemble est proposée, la compétition ne l'est pas.
    const proposees = page.getByRole('region', { name: 'Sorties qui ressemblent à la première' });
    await expect(proposees.getByRole('listitem')).toHaveCount(1);
    await proposees.getByRole('link').click();
    await expect(page.getByText('Ces deux sorties se comparent.')).toBeVisible();
    await expect(page.getByRole('table', { name: /Les deux sorties/ })).toContainText('−2');
    await verifierAccessibilite(page);
    await page.getByLabel('Note (facultatif)').fill('Même boucle, plus froid.');
    await page.getByRole('button', { name: 'Garder la comparaison' }).click();
    await expect(page.getByText('Comparaison gardée.', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Comparaisons gardées' })).toContainText('Même boucle, plus froid.');
  });

  await test.step('deux sorties trop différentes ne se comparent pas, et la page dit pourquoi', async () => {
    const seconde = page.getByLabel('Seconde sortie');
    const competition = await seconde.locator('option', { hasText: 'Course d’essai' }).getAttribute('value');
    await seconde.selectOption(competition);
    await page.getByRole('button', { name: 'Comparer', exact: true }).click();
    await expect(page.getByText('Ces deux sorties ne se comparent pas.').first()).toBeVisible();
    await expect(page.getByText('Le type de séance n’est pas le même.')).toBeVisible();
    await verifierAccessibilite(page);
  });

  await test.step('deux périodes côte à côte', async () => {
    await ouvrirPage(page, 'Deux périodes');
    await page.getByLabel('Début de la première période').fill(ilYA(56));
    await page.getByLabel('Début de la seconde période').fill(ilYA(21));
    await page.getByLabel('Nombre de semaines').selectOption('4');
    await page.getByRole('button', { name: 'Comparer les périodes' }).click();
    await expect(page.getByRole('table', { name: /Les deux périodes/ })).toContainText('26 km');
    await verifierAccessibilite(page);
  });

  await test.step('un rapport s’ouvre, s’imprime, se télécharge, et ne change plus', async () => {
    await ouvrirPage(page, 'Rapports');
    await page.getByLabel('Titre (facultatif)').fill('Avant le 10 km');
    await page.getByLabel('Début de la période').fill(ilYA(21));
    await page.getByLabel('Nombre de semaines').selectOption('4');
    await page.getByRole('button', { name: 'Créer le rapport' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Avant le 10 km' })).toBeVisible();
    rapport = page.url();
    const resume = page.getByRole('region', { name: 'La période et celle d’avant' });
    await expect(resume).toContainText('26 km');
    await expect(page.getByRole('button', { name: 'Imprimer ou enregistrer en PDF' })).toBeVisible();
    await verifierAccessibilite(page);
    const { fichier, texte } = await telecharger(page, 'Télécharger les chiffres (CSV)');
    expect(fichier).toMatch(/^performance-lab-rapport.*\.csv$/);
    expect(texte).toContain('Temps estimé;');

    // Le journal change ensuite : la vue d'ensemble suit, le rapport reste.
    await page.goto(`${boucles[1]}`);
    await page.locator('summary', { hasText: 'Supprimer la sortie' }).click();
    await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(page).not.toHaveURL(boucles[1] ?? '');
    await page.goto(rapport);
    await expect(resume).toContainText('26 km');
    // La comparaison gardée part avec la sortie supprimée.
    await page.goto(`${LAB}/comparer`);
    await expect(page.getByText('Aucune comparaison gardée.')).toBeVisible();
  });

  await test.step('personne d’autre ne lit ce rapport', async () => {
    const voisin = await ouvrirMembre(browser, testInfo, 'lab-voisin');
    expect((await voisin.page.goto(rapport))?.status()).toBe(404);
    expect((await voisin.page.request.get(`${rapport}/export`)).status()).toBe(404);
    await voisin.contexte.close();
    const visiteur = await browser.newContext({ ...testInfo.project.use });
    const lu = await visiteur.request.get(`${rapport}/export`, { maxRedirects: 0 });
    expect([302, 303, 307, 401]).toContain(lu.status());
    await visiteur.close();
  });

  await test.step('retirer l’accord efface les mesures et le rapport qui en reprend', async () => {
    await page.goto('/mon-espace/confidentialite#lab-titre');
    const lab = page.locator('section[aria-labelledby="lab-titre"]');
    await expect(lab).toContainText('2 mesures sont gardées.');
    await lab.getByRole('button', { name: 'Retirer l’accord des mesures' }).click();
    await expect(page.getByText(/^Accord retiré\. Vos mesures/)).toBeVisible();
    await verifierAccessibilite(page);
    expect((await page.goto(rapport))?.status()).toBe(404);
    await page.goto(`${LAB}/mesures`);
    await expect(page.getByText('Aucun accord pour les mesures.')).toBeVisible();
    await expect(page.getByText('190')).toHaveCount(0);
  });
  await contexte.close();
});

test('en anglais, le Lab, ses mesures et ses rapports se lisent en anglais', async ({ browser }, testInfo) => {
  test.skip(process.env.RUNAX_STOCKAGE !== 'postgres', 'Le serveur bilingue a ses propres données avec les fichiers.');
  testInfo.setTimeout(240_000);
  const { contexte, page } = await ouvrirMembre(browser, testInfo, 'lab-en');
  await ajouterSortie(page, {
    date: ilYA(6),
    type: 'course',
    km: '10',
    duree: '45:00',
    effort: '9',
    titre: 'Test race',
  });
  // La même session sur le serveur bilingue : les deux lisent la même base.
  const base = `http://localhost:${PORT_LANGUES_E2E}/en${LAB}`;
  await page.goto(base);
  await expect(page.getByRole('table', { name: /^Best time/ })).toContainText('45:00');
  await verifierAccessibilite(page);
  const nav = page.getByRole('navigation', { name: 'Performance Lab pages' });
  for (const nom of ['Measurements', 'Two runs', 'Two periods', 'Reports']) {
    await nav.getByRole('link', { name: nom }).click();
    await expect(page).toHaveURL(new RegExp(`^${base}/`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    await verifierAccessibilite(page);
  }
  await contexte.close();
});
