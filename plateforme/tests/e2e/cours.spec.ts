import AxeBuilder from '@axe-core/playwright';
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
  await page.addInitScript(() => {
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: '2026-12-01T00:00:00.000Z',
        mesure: false,
        preferences: false,
      }),
    );
  });
});

const cartes = (page: Page) => page.locator('.carte-cours');

test('catalogue : filtres combinables, recherche, tri et adresse partageable', async ({ page }) => {
  await page.goto('/fr/cours');
  await expect(cartes(page)).toHaveCount(9);
  await sansViolation(page);

  await page.getByLabel('Discipline').selectOption('trail');
  // Le cours de trail et les cours « toutes disciplines ».
  await expect(cartes(page)).toHaveCount(7);
  await expect(page.getByRole('link', { name: 'Franchir les barrières du steeple' })).toHaveCount(
    0,
  );
  await page.getByLabel('Niveau').selectOption('intermediaire');
  await expect(page.getByRole('link', { name: 'Monter et descendre en trail' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Les bases de la foulée' })).toHaveCount(0);
  await expect(page).toHaveURL(/discipline=trail&niveau=intermediaire/);

  await page.reload();
  await expect(page.getByLabel('Discipline')).toHaveValue('trail');
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(cartes(page)).toHaveCount(9);

  await page.getByLabel('Rechercher').fill('riviere');
  await expect(cartes(page)).toHaveCount(1);
  await expect(page.locator('.catalogue__compte')).toHaveText('1 cours correspond');
  await page.getByLabel('Rechercher').fill('natation');
  await expect(page.getByText('Aucun cours ne correspond')).toBeVisible();
  await page.getByLabel('Rechercher').fill('');

  await page.getByLabel('Trier').selectOption('duree');
  await expect(cartes(page).first()).toContainText('Bien utiliser la vidéothèque');
  await expect(cartes(page).last()).toContainText('Monter et descendre en trail');
  await expect(cartes(page).filter({ hasText: 'Vidéo BENEX ATHLETIC à produire' })).toHaveCount(8);
});

test('cours : texte de la leçon, leçon lue et reprise à la suivante', async ({ page }) => {
  await page.goto('/fr/cours/preparer-son-premier-10-km');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Préparer son premier 10 km' }),
  ).toBeVisible();
  await sansViolation(page);
  await page.getByRole('link', { name: 'Commencer le cours' }).click();
  await page.waitForURL('**/preparer-son-premier-10-km/allure-et-regularite');
  await expect(page.locator('.lecteur').getByText('Vidéo BENEX ATHLETIC à produire')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Texte de la leçon' })).toBeVisible();
  await sansViolation(page);
  await page.getByRole('button', { name: 'J’ai lu cette leçon' }).click();
  await expect(page.getByText('Leçon marquée comme lue.')).toBeVisible();

  await page.goto('/fr/cours/preparer-son-premier-10-km');
  await expect(page.locator('.lecon').first()).toContainText('Terminée');
  const reprendre = page.getByRole('link', { name: 'Reprendre' });
  await expect(reprendre).toHaveAttribute(
    'href',
    '/fr/cours/preparer-son-premier-10-km/la-semaine-type',
  );

  await page.goto('/fr/cours');
  await expect(cartes(page).filter({ hasText: 'Préparer son premier 10 km' })).toContainText(
    '1 sur 3 leçons terminées',
  );
});

test('lecteur : sous-titres, chapitres, vitesse, clavier et reprise', async ({ page }) => {
  await page.goto('/fr/cours/bien-utiliser-la-videotheque/le-lecteur');
  const video = page.locator('video');
  await expect(video).toHaveAttribute('aria-label', 'Vidéo : Le lecteur en 30 secondes');
  await expect(video.locator('track')).toHaveAttribute('kind', 'captions');
  await expect(page.locator('.lecteur .etiquette-exemple')).toHaveText('Exemple');
  await expect(page.getByRole('heading', { name: 'Transcription' })).toBeVisible();
  await page.waitForFunction(() => (document.querySelector('video')?.readyState ?? 0) >= 1);
  await sansViolation(page);

  const temps = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await page.getByRole('button', { name: /0:10 Chapitres/ }).click();
  await expect.poll(temps).toBeCloseTo(10, 0);
  await expect(page.getByRole('button', { name: /0:10 Chapitres/ })).toHaveAttribute(
    'aria-current',
    'true',
  );

  await video.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(temps).toBeCloseTo(15, 0);

  await page.getByLabel('Vitesse').selectOption('1.5');
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5);

  const sousTitres = page.getByRole('button', { name: 'Sous-titres', exact: true });
  await expect(sousTitres).toHaveAttribute('aria-pressed', 'true');
  await sousTitres.click();
  expect(await video.evaluate((v: HTMLVideoElement) => v.textTracks[0]?.mode)).toBe('hidden');

  await page.reload();
  await expect(page.getByText('Reprise à 0:15.')).toBeVisible();
  await expect.poll(temps).toBeCloseTo(15, 0);
  await page.getByRole('button', { name: 'Recommencer au début' }).click();
  await expect.poll(temps).toBe(0);

  await page.goto('/fr/cours/bien-utiliser-la-videotheque');
  await expect(page.getByRole('link', { name: 'Reprendre' })).toBeVisible();
});

test('vidéothèque : les données de cours sont dans Mes données', async ({ page }) => {
  await page.goto('/fr/cours/renforcement-du-coureur/pieds-et-mollets');
  await page.getByRole('button', { name: 'J’ai lu cette leçon' }).click();
  await page.goto('/fr/mes-donnees');
  await expect(page.getByRole('region', { name: 'Inventaire des données' })).toContainText(
    'Votre progression dans les cours',
  );
});
