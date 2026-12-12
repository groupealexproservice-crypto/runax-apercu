import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: new Date().toISOString(),
        mesure: false,
        preferences: false,
      }),
    );
  });
});

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function sansViolation(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(r.violations.map((v) => `${v.id} : ${v.help}`)).toEqual([]);
}

test('outils : la page liste les quatre outils', async ({ page }) => {
  await page.goto('/fr/outils');
  for (const nom of ['Minuteur', 'Allures', 'Chronomètre', 'Import']) {
    await expect(
      page
        .locator('main')
        .getByRole('link', { name: new RegExp(nom, 'i') })
        .first(),
    ).toBeVisible();
  }
});

test('calculateur : 10 km en 50:00 donne 5:00 /km et 12 km/h', async ({ page }) => {
  await page.goto('/fr/outils/allures');
  await expect(page.getByLabel('Distance', { exact: true })).toHaveValue('10km');
  const temps = page.getByLabel('Temps', { exact: true });
  await temps.fill('50:00');
  const resultat = page.locator('.resultat');
  await expect(resultat).toContainText('5:00');
  await expect(resultat).toContainText('12');
  await expect(page.getByText('estimation, pas une promesse', { exact: false })).toBeVisible();
  await temps.fill('abc');
  await expect(page.getByRole('alert')).toContainText('Indiquez un temps');
});

test('chronomètre : départ, tour, pause et remise à zéro', async ({ page }) => {
  await page.goto('/fr/outils/chronometre');
  await page.getByRole('button', { name: 'Départ' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Tour' }).click();
  await expect(page.getByRole('region', { name: 'Tours' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  await expect(page.locator('.affichage')).not.toHaveText('00:00.00');
  await sansViolation(page);
  await page.getByRole('button', { name: 'Remettre à zéro' }).click();
  await expect(page.getByRole('button', { name: 'Départ' })).toBeVisible();
});

test('minuteur : lancer une séance, voir l’étape, arrêter', async ({ page }) => {
  await page.goto('/fr/outils/minuteur');
  await page.getByRole('button', { name: 'Démarrer la séance' }).click();
  const seance = page.locator('.minuteur-seance');
  await expect(seance).toBeVisible();
  await expect(seance.getByRole('heading', { level: 2 })).toHaveText('Échauffement');
  await expect(seance.getByRole('heading', { level: 2 })).toBeFocused();
  await sansViolation(page);
  await seance.getByRole('button', { name: 'Pause' }).click();
  await expect(seance.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  await seance.getByRole('button', { name: 'Arrêter' }).click();
  await expect(page.getByRole('button', { name: 'Démarrer la séance' })).toBeVisible();
});

test('import : un fichier d’exemple affiche un résumé marqué « Exemple »', async ({ page }) => {
  await page.goto('/fr/outils/import');
  await page.getByRole('button', { name: 'Exemple GPX' }).click();
  const resume = page.locator('.resume');
  await expect(resume.getByRole('heading', { name: 'Résumé de la sortie' })).toBeVisible();
  await expect(resume.locator('.etiquette-exemple')).toHaveText('Exemple');
  await expect(resume).toContainText('km');
  await expect(page.getByRole('region', { name: 'Découpage par kilomètre' })).toBeVisible();
  await sansViolation(page);
});

test('import : un fichier choisi sur l’appareil est lu localement', async ({ page }) => {
  await page.goto('/fr/outils/import');
  const requetes: string[] = [];
  page.on('request', (r) => requetes.push(r.method()));
  await page.locator('[data-fichier-trace]').setInputFiles('public/exemples/exemple-sortie.tcx');
  await expect(page.locator('.resume')).toBeVisible();
  // Le fichier n'est envoyé nulle part : aucune requête POST.
  expect(requetes.filter((m) => m !== 'GET')).toEqual([]);
});
