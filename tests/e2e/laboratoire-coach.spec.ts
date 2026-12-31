import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { refuserTemoins } from './controles';
import { attendreCourriel, lienDe } from './courriels';

interface CompteTest {
  pseudo: string;
  courriel: string;
  motDePasse: string;
}

interface Session {
  contexte: BrowserContext;
  page: Page;
}

function nouveauMotDePasse(): string {
  return randomBytes(12).toString('base64url');
}

function adresseDeTest(): string {
  return `198.51.100.${randomInt(1, 255)}`;
}

async function ouvrir(browser: Browser, testInfo: TestInfo): Promise<Session> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL: testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': adresseDeTest() },
  });
  return { contexte, page: await contexte.newPage() };
}

async function inscrire(page: Page, compte: CompteTest): Promise<void> {
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await page.getByLabel('Pseudo public').fill(compte.pseudo);
  await page.getByLabel('Courriel').fill(compte.courriel);
  await page.getByLabel('Mot de passe').fill(compte.motDePasse);
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}

async function confirmerAdresse(page: Page, compte: CompteTest): Promise<void> {
  const message = await attendreCourriel(compte.courriel, '/compte/verifier#jeton=');
  await page.goto(lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
}

test('le coach d’un suivi actif lit le profil et la mesure ; un autre compte ne les voit pas', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const suffixe = randomBytes(3).toString('hex');
  const admin: CompteTest = {
    pseudo: `test-admin-lab-${suffixe}`,
    courriel: `admin-lab-coach-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const coach: CompteTest = {
    pseudo: `test-coach-lab-${suffixe}`,
    courriel: `test-coach-lab-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const athlete: CompteTest = {
    pseudo: `test-athlete-lab-${suffixe}`,
    courriel: `test-athlete-lab-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const tiers: CompteTest = {
    pseudo: `test-tiers-lab-${suffixe}`,
    courriel: `test-tiers-lab-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };

  const adminSession = await ouvrir(browser, testInfo);
  const coachSession = await ouvrir(browser, testInfo);
  const athleteSession = await ouvrir(browser, testInfo);
  const tiersSession = await ouvrir(browser, testInfo);

  try {
    await inscrire(adminSession.page, admin);
    await confirmerAdresse(adminSession.page, admin);
    await inscrire(coachSession.page, coach);
    await inscrire(athleteSession.page, athlete);
    await inscrire(tiersSession.page, tiers);

    await adminSession.page.goto('/administration/coachs');
    await adminSession.page.getByLabel('Pseudo du compte').fill(coach.pseudo);
    await adminSession.page.getByRole('button', { name: 'Accorder le rôle coach' }).click();
    await expect(
      adminSession.page.getByRole('status').filter({ hasText: `Rôle coach accordé à ${coach.pseudo}` }),
    ).toBeVisible();
    await adminSession.page.getByLabel('Pseudo du coach').fill(coach.pseudo);
    await adminSession.page.getByLabel('Pseudo de l’athlète').fill(athlete.pseudo);
    await adminSession.page.getByRole('button', { name: 'Proposer l’affectation' }).click();
    await expect(adminSession.page.getByRole('status').filter({ hasText: 'Proposition envoyée' })).toBeVisible();

    await athleteSession.page.goto('/mon-espace/coaching');
    await athleteSession.page.getByLabel('J’ai lu cet avertissement et je l’accepte.').check();
    await athleteSession.page.getByRole('button', { name: 'Accepter' }).click();
    await expect(athleteSession.page.getByRole('status').filter({ hasText: 'Coaching accepté' })).toBeVisible();

    await athleteSession.page.goto('/mon-espace/performance');
    const profil = athleteSession.page.getByRole('region', { name: 'Profil du laboratoire' });
    await profil.getByLabel('Discipline').selectOption('route');
    await profil.getByLabel('Objectif du laboratoire').fill('10 km');
    await athleteSession.page.getByRole('button', { name: 'Enregistrer le profil du laboratoire' }).click();
    await expect(athleteSession.page.getByText('Route · 10 km')).toBeVisible();
    const mesure = athleteSession.page.getByRole('region', { name: 'Mesure du laboratoire' });
    await mesure.getByLabel('Valeur', { exact: true }).fill('246');
    await mesure.getByRole('button', { name: 'Enregistrer la mesure' }).click();
    await expect(athleteSession.page.getByText('Allure · 246 s/km')).toBeVisible();
    const prevu = athleteSession.page.getByRole('region', { name: 'Séance prévue' });
    await prevu.getByLabel('Durée prévue').fill('41:00');
    await prevu.getByLabel('Distance prévue (km)').fill('10');
    await athleteSession.page.getByRole('button', { name: 'Enregistrer la séance prévue' }).click();
    await expect(athleteSession.page.getByText('prévu 41:00 · 10 km')).toBeVisible();
    await athleteSession.page.goto('/mon-espace/sorties/nouvelle');
    await athleteSession.page.getByLabel('Date').fill(dateDuJour(new Date()));
    await athleteSession.page.getByLabel('Titre').fill('Course du jour fictive');
    await athleteSession.page.getByLabel('Distance (km)').fill('5');
    await athleteSession.page.getByLabel('Durée', { exact: true }).fill('25:00');
    await athleteSession.page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(athleteSession.page.getByRole('heading', { level: 1 })).toHaveText('Course du jour fictive');

    await coachSession.page.goto('/mon-espace/coach');
    await coachSession.page.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await expect(coachSession.page.getByRole('heading', { name: 'Profil du laboratoire' })).toBeVisible();
    await expect(coachSession.page.getByText('Route · 10 km')).toBeVisible();
    await expect(coachSession.page.getByRole('heading', { name: 'Mesures du laboratoire' })).toBeVisible();
    await expect(coachSession.page.getByText('Allure · 246 s/km')).toBeVisible();
    await expect(coachSession.page.getByRole('button', { name: 'Corriger la mesure' })).toHaveCount(0);
    await expect(coachSession.page.getByRole('button', { name: 'Retirer cette mesure' })).toHaveCount(0);
    await expect(coachSession.page.getByRole('heading', { name: 'Séances prévues aujourd’hui' })).toBeVisible();
    await expect(coachSession.page.getByText('Prévu 41:00 · 10 km')).toBeVisible();
    await expect(coachSession.page.getByRole('button', { name: 'Enregistrer la séance prévue' })).toHaveCount(0);
    await expect(coachSession.page.getByRole('heading', { name: 'Courses réalisées aujourd’hui' })).toBeVisible();
    await expect(coachSession.page.getByText('Course du jour fictive · 5 km · 25:00')).toBeVisible();
    await expect(coachSession.page.getByRole('link', { name: 'Course du jour fictive' })).toHaveCount(0);

    expect((await tiersSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);
    await athleteSession.page.goto('/mon-espace/coach');
    expect(athleteSession.page.url()).toContain('/mon-espace/coach');
    expect((await athleteSession.page.goto(coachSession.page.url()))?.status()).toBe(404);
  } finally {
    await adminSession.contexte.close();
    await coachSession.contexte.close();
    await athleteSession.contexte.close();
    await tiersSession.contexte.close();
  }
});
