import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function sansViolation(page: Page) {
  // L'en-tête collant peut recouvrir un bouton après un défilement : axe le compterait comme masqué.
  await page.evaluate(() => window.scrollTo(0, 0));
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(
    r.violations.map(
      (v) => `${v.id} : ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  // Un mercredi, quatre jours après la sortie du fichier d'exemple TCX (samedi 6 juin 2026).
  await page.clock.setFixedTime(new Date('2026-06-10T08:00:00'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: '2026-06-01T00:00:00.000Z',
        mesure: false,
        preferences: false,
      }),
    );
  });
});

const runaxCles = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((c) => c.startsWith('runax.'))
      .sort(),
  );

test('progression : sans données, un état vide explique comment commencer', async ({ page }) => {
  await page.goto('/fr/progression');
  await expect(page.getByRole('heading', { name: 'Votre progression commence ici' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Construisez votre plan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Importez une sortie' })).toBeVisible();
  // Aucun faux graphique.
  await expect(page.locator('.volume')).toHaveCount(0);
  await sansViolation(page);
});

test('progression : saisir des records, le meilleur est mis en avant', async ({ page }) => {
  await page.goto('/fr/progression');
  const temps = page.getByLabel('Temps');
  await page.getByLabel('Épreuve').selectOption('5km');
  await temps.fill('abc');
  await page.getByRole('button', { name: 'Ajouter le record' }).click();
  await expect(page.getByRole('alert')).toContainText('h:mm:ss');

  await temps.fill('25:10');
  await page.getByRole('button', { name: 'Ajouter le record' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Record ajouté' })).toBeVisible();
  await temps.fill('24:30');
  await page.getByRole('button', { name: 'Ajouter le record' }).click();

  const liste = page.getByRole('region', { name: 'Liste de vos records' });
  await expect(liste.locator('tbody tr')).toHaveCount(2);
  await expect(liste.locator('tr.meilleur')).toContainText('24:30');
  // Des records seuls ouvrent le tableau de bord, sans inventer de séances.
  await expect(page.getByRole('heading', { name: 'Volume par semaine' })).toBeVisible();
  await sansViolation(page);

  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Liste de vos records' }).locator('tbody tr'),
  ).toHaveCount(2);
});

test('import : un résumé sans GPS s’ajoute à la progression', async ({ page }) => {
  await page.goto('/fr/outils/import');
  await page.getByRole('button', { name: 'Exemple GPX' }).click();
  await expect(page.getByText('Un fichier d’exemple ne s’ajoute pas')).toBeVisible();

  await page.locator('[data-fichier-trace]').setInputFiles('public/exemples/exemple-sortie.tcx');
  await page.getByRole('button', { name: 'Ajouter à ma progression' }).click();
  await expect(page.getByText('Résumé ajouté.')).toBeVisible();

  const sorties = await page.evaluate(() => localStorage.getItem('runax.sorties'));
  expect(sorties).not.toBeNull();
  expect(sorties).not.toMatch(/lat|lon|position/i);
  expect(JSON.parse(sorties ?? '[]')[0].date).toBe('2026-06-06');

  await page.getByRole('link', { name: 'Voir ma progression' }).click();
  await page.waitForURL('**/fr/progression');
  await expect(page.getByRole('region', { name: 'Liste des sorties importées' })).toContainText(
    '6 juin 2026',
  );
  await expect(page.locator('.indicateurs')).toContainText('1 semaine');
  await page.getByText('Voir les chiffres en tableau').click();
  await expect(page.getByRole('region', { name: 'Chiffres du volume hebdomadaire' })).toBeVisible();
  await sansViolation(page);

  await page.getByRole('button', { name: /Retirer la sortie/ }).click();
  await expect(page.getByRole('heading', { name: 'Votre progression commence ici' })).toBeVisible();
});

test('mes données : inventaire, export JSON et suppression complète', async ({ page }) => {
  await page.goto('/fr/progression');
  await page.getByLabel('Temps').fill('24:30');
  await page.getByRole('button', { name: 'Ajouter le record' }).click();

  await page.goto('/fr/mes-donnees');
  const inventaire = page.getByRole('region', { name: 'Inventaire des données' });
  await expect(inventaire).toContainText('runax.records');
  await expect(inventaire).toContainText('runax.temoins');
  await sansViolation(page);

  const attente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter mes données' }).click();
  const fichier = await attente;
  expect(fichier.suggestedFilename()).toBe('runax-mes-donnees-2026-06-10.json');
  const contenu = JSON.parse(readFileSync(await fichier.path(), 'utf8')) as {
    donnees: Record<string, unknown>;
  };
  expect(Object.keys(contenu.donnees)).toEqual(['runax.records', 'runax.temoins']);

  await page.getByRole('button', { name: 'Tout supprimer' }).click();
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeFocused();
  await sansViolation(page);
  await page.getByRole('button', { name: 'Oui, tout supprimer' }).click();
  await expect(page.getByText('Aucune donnée BENEX ATHLETIC n’est gardée sur cet appareil.')).toBeVisible();
  expect(await runaxCles(page)).toEqual([]);
});

test('mes données : le lien est dans le pied de page', async ({ page }) => {
  await page.goto('/fr');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Mes données' }).click();
  await page.waitForURL('**/fr/mes-donnees');
  await expect(page.getByRole('heading', { level: 1, name: 'Mes données' })).toBeVisible();
});
