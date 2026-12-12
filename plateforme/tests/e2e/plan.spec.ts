import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
async function sansViolation(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(r.violations.map((v) => `${v.id} : ${v.help}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  // Un lundi : le plan peut commencer aujourd'hui, la semaine 1 est la semaine en cours.
  await page.clock.setFixedTime(new Date('2027-01-04T08:00:00'));
  await page.addInitScript(() => {
    localStorage.setItem(
      'runax.temoins',
      JSON.stringify({
        version: 1,
        date: '2027-01-01T00:00:00.000Z',
        mesure: false,
        preferences: false,
      }),
    );
  });
});

async function genererPlan(page: Page) {
  await page.goto('/fr/plan');
  await expect(page.getByText('Question 1 sur 9')).toBeVisible();
  await sansViolation(page);
  for (let i = 1; i < 9; i++) {
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText(`Question ${i + 1} sur 9`)).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Avant de commencer' })).toBeVisible();
  await page.getByRole('radio', { name: /lundi 4 janvier/ }).check();
  await page.getByRole('button', { name: 'Générer mon plan' }).click();
  await page.waitForURL('**/fr/plan/calendrier');
}

test('questionnaire : une question par écran, avertissement, puis plan', async ({ page }) => {
  await genererPlan(page);
  await expect(page.getByRole('heading', { name: 'Semaine 1 sur 10' })).toBeVisible();
  await expect(page.locator('.etiquette-exemple').first()).toHaveText('Exemple');
  await expect(page.getByText('Plan à valider par un entraîneur.')).toBeVisible();
  await sansViolation(page);
});

test('questionnaire : les jours doivent suffire au nombre de séances', async ({ page }) => {
  await page.goto('/fr/plan');
  for (let i = 1; i < 6; i++) await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Question 6 sur 9')).toBeVisible();
  await page.getByRole('checkbox', { name: 'lundi' }).check();
  await page.getByRole('checkbox', { name: 'mercredi' }).uncheck();
  await page.getByRole('checkbox', { name: 'vendredi' }).uncheck();
  await page.getByRole('checkbox', { name: 'samedi' }).uncheck();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('alert')).toContainText('au moins 4 jours');
});

test('calendrier : détail, pourquoi, séance manquée et adaptation', async ({ page }) => {
  await genererPlan(page);
  const cle = page
    .locator('.seance-cal')
    .filter({ has: page.getByRole('link', { name: 'Lancer dans le minuteur' }) })
    .first();
  await cle.locator('summary').first().click();
  await cle.getByText('Pourquoi cette séance ?').click();
  await expect(cle.getByText(/Phase fondation/)).toBeVisible();
  await sansViolation(page);
  await cle.getByRole('button', { name: 'Manquée' }).click();
  await expect(page.locator('.ajustements')).toContainText('on ne la rattrape pas');
  await expect(cle).toHaveAttribute('data-etat', 'manquee');
  // L'état reste après un rechargement : le plan est gardé sur l'appareil.
  await page.reload();
  await expect(page.locator('.seance-cal[data-etat="manquee"]')).toHaveCount(1);
});

test('calendrier : reporter une séance sur un jour libre', async ({ page }) => {
  await genererPlan(page);
  const premiere = page.locator('.seance-cal').first();
  await premiere.locator('summary').first().click();
  await premiere.getByRole('button', { name: 'Reporter' }).click();
  await expect(page.locator('.seance-cal[data-etat="reportee"]')).toHaveCount(1);
});

test('calendrier : vue mois et retour à la semaine', async ({ page }) => {
  await genererPlan(page);
  await page.getByRole('button', { name: 'Mois' }).click();
  await expect(page.locator('table.mois caption')).toContainText('janvier');
  await sansViolation(page);
  await page.locator('button.mois__jour').nth(5).click();
  await expect(page.getByRole('heading', { name: /Semaine \d+ sur 10/ })).toBeFocused();
});

test('calendrier : export .ics valide', async ({ page }) => {
  await genererPlan(page);
  const [telechargement] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Exporter vers mon agenda/ }).click(),
  ]);
  expect(telechargement.suggestedFilename()).toBe('runax-plan.ics');
  const flux = await telechargement.createReadStream();
  const morceaux: Buffer[] = [];
  for await (const m of flux) morceaux.push(m as Buffer);
  const ics = Buffer.concat(morceaux).toString('utf8');
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  expect(ics).toContain('BEGIN:VEVENT');
  expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
});

test('calendrier : une séance se lance dans le minuteur en un geste', async ({ page }) => {
  await genererPlan(page);
  const cle = page
    .locator('.seance-cal')
    .filter({ has: page.getByRole('link', { name: 'Lancer dans le minuteur' }) })
    .first();
  await cle.locator('summary').first().click();
  await cle.getByRole('link', { name: 'Lancer dans le minuteur' }).click();
  await page.waitForURL('**/fr/outils/minuteur?*');
  const seance = page.locator('.minuteur-seance');
  await expect(seance).toBeVisible();
  await expect(seance.locator('.seance-plan')).toContainText('Séance du plan');
  await expect(seance.getByRole('heading', { level: 2 })).toHaveText('Échauffement');
  await expect(page).not.toHaveURL(/lancer=1/);
  await sansViolation(page);
});

test('plan existant : résumé, puis modification des réponses', async ({ page }) => {
  await genererPlan(page);
  await page.goto('/fr/plan');
  await expect(page.getByRole('heading', { name: 'Votre plan : 10 km' })).toBeVisible();
  await page.getByRole('button', { name: 'Modifier mes réponses' }).click();
  await expect(page.getByText('Question 1 sur 9')).toBeVisible();
});
