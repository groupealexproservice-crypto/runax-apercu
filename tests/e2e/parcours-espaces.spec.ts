import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { codeTotp } from '../../lib/domain/second-facteur';
import { dateDuJour } from '../../lib/domain/validation';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { attendreCourriel, lienDe } from './courriels';

/**
 * Parcours réels entre Athlète, Entraîneur, Laboratoire, Intelligence, Administration et coaching humain à 35 $ CA HT.
 * Les comptes sont fictifs (domaine .test, pseudo test-…). Aucun paiement n’est ouvert.
 */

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

async function seDeconnecter(page: Page): Promise<void> {
  if ((await page.getByRole('button', { name: 'Se déconnecter' }).count()) === 0) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  }
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function enregistrerSortie(page: Page, titre: string): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(dateDuJour(new Date()));
  await page.getByLabel('Titre').fill(titre);
  await page.getByLabel('Distance (km)').fill('5,5');
  await page.getByLabel('Durée', { exact: true }).fill('30:00');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
  return new URL(page.url()).pathname;
}

function carte(page: Page, titre: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: titre, exact: true }) });
}

async function attendreNouveauCode(secret: string, precedent: string): Promise<string> {
  for (let essai = 0; essai < 40; essai++) {
    const code = codeTotp(secret, new Date());
    if (code !== precedent) return code;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('La fenêtre TOTP n’a pas avancé.');
}

test('athlète, laboratoire, intelligence, administration et coaching 35 $ restent isolés et verrouillés', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(180_000);
  const suffixe = randomBytes(3).toString('hex');
  const admin: CompteTest = {
    pseudo: `test-adm-${suffixe}`,
    courriel: `admin-espaces-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const athlete: CompteTest = {
    pseudo: `test-ath-${suffixe}`,
    courriel: `test-ath-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const autre: CompteTest = {
    pseudo: `test-aut-${suffixe}`,
    courriel: `test-aut-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const coach: CompteTest = {
    pseudo: `test-coa-${suffixe}`,
    courriel: `test-coa-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const titre = `Sortie privée ${suffixe}`;
  const mois = dateDuJour(new Date()).slice(0, 7);

  const adminSession = await ouvrir(browser, testInfo);
  const athleteSession = await ouvrir(browser, testInfo);
  const autreSession = await ouvrir(browser, testInfo);
  const coachSession = await ouvrir(browser, testInfo);

  try {
    await inscrire(adminSession.page, admin);
    await confirmerAdresse(adminSession.page, admin);
    await inscrire(athleteSession.page, athlete);
    await inscrire(autreSession.page, autre);
    await inscrire(coachSession.page, coach);

    const cheminSortie = await enregistrerSortie(athleteSession.page, titre);

    await athleteSession.page.goto('/mon-espace');
    await athleteSession.page.getByRole('main').locator('a.btn[href="/mon-espace/intelligence"]').click();
    await expect(athleteSession.page.getByRole('heading', { level: 1 })).toHaveText('Intelligence d’entraînement');
    await expect(carte(athleteSession.page, 'Athlète numérique')).toContainText(
      /(?:^|\D)1\s+séances?\s+autorisées?,\s+5,5\s+km connus/,
    );
    await expect(carte(athleteSession.page, 'Hub de données')).toContainText(/(?:^|\D)1\s+séances?\s+lues?\b/);
    // Une seule séance : le moteur expose un score indisponible, jamais un score artificiel.
    const scoreAthlete = carte(athleteSession.page, 'Score de progression').getByTestId('score-etat');
    await expect(scoreAthlete).toHaveAttribute('data-etat', 'indisponible');
    await expect(scoreAthlete).toHaveText(
      'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
    );
    await expect(scoreAthlete).not.toContainText(/\d+\s*\/\s*100/);
    await verifierAccessibilite(athleteSession.page);

    await athleteSession.page.goto('/mon-espace/performance');
    await expect(athleteSession.page.getByRole('heading', { name: 'Laboratoire de performance' })).toBeVisible();
    await expect(athleteSession.page.getByText(/Semaine en cours\s*:\s*5,5\s+km/)).toBeVisible();
    await verifierAccessibilite(athleteSession.page);

    const recapAthlete = await athleteSession.page.request.get(`/api/recaps/${mois}`);
    expect(recapAthlete.status()).toBe(200);
    const corpsAthlete = (await recapAthlete.json()) as { recap?: { totaux?: { sorties?: number; metres?: number } } };
    expect(corpsAthlete.recap?.totaux?.sorties).toBe(1);
    expect(corpsAthlete.recap?.totaux?.metres).toBe(5500);

    await autreSession.page.goto('/mon-espace/intelligence');
    await expect(carte(autreSession.page, 'Hub de données')).toContainText(/(?:^|\D)0\s+séances?\s+lues?\b/);
    const scoreAutre = carte(autreSession.page, 'Score de progression').getByTestId('score-etat');
    await expect(scoreAutre).toHaveAttribute('data-etat', 'vide');
    await expect(scoreAutre).toHaveText('Score vide : aucune course autorisée sur 28 jours.');
    await expect(scoreAutre).not.toContainText(/\d+\s*\/\s*100/);
    await expect(autreSession.page.getByText(titre, { exact: true })).toHaveCount(0);
    expect((await autreSession.page.goto(cheminSortie))?.status()).toBe(404);
    expect((await autreSession.page.goto('/administration'))?.status()).toBe(404);
    expect((await autreSession.page.goto('/administration/coachs'))?.status()).toBe(404);
    expect((await autreSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);
    const recapAutre = await autreSession.page.request.get(`/api/recaps/${mois}`);
    expect(recapAutre.status()).toBe(200);
    const corpsAutre = (await recapAutre.json()) as { recap?: { totaux?: { sorties?: number; metres?: number } } };
    expect(corpsAutre.recap?.totaux?.sorties).toBe(0);
    expect(corpsAutre.recap?.totaux?.metres).toBe(0);
    expect(JSON.stringify(corpsAutre)).not.toContain(titre);

    expect((await coachSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);
    expect((await athleteSession.page.goto('/administration'))?.status()).toBe(404);

    await adminSession.page.goto('/administration');
    await expect(adminSession.page.getByRole('heading', { level: 1 })).toHaveText('Pilotage');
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

    await coachSession.page.goto('/mon-espace');
    await coachSession.page.getByRole('main').locator('a.btn[href="/mon-espace/coach"]').click();
    await expect(coachSession.page.getByRole('heading', { level: 1 })).toBeVisible();
    await coachSession.page.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await expect(coachSession.page.getByText(titre)).toHaveCount(0);

    await athleteSession.page.goto('/abonnement');
    await expect(athleteSession.page.getByRole('heading', { level: 1 })).toHaveText('Coaching humain');
    await expect(athleteSession.page.getByText('Paiement non activé')).toBeVisible();
    await expect(athleteSession.page.getByRole('row', { name: 'Coaching humain, avant taxes' })).toContainText(/35/);
    await expect(athleteSession.page.getByText('Le paiement n’est pas encore ouvert.')).toBeVisible();
    await expect(athleteSession.page.getByRole('button', { name: /paiement/i })).toHaveCount(0);
    await verifierAccessibilite(athleteSession.page);

    // Un visiteur sans cookie de session est refusé côté API, pas seulement dans l’interface.
    const visiteur = await browser.newContext({
      extraHTTPHeaders: { 'x-forwarded-for': adresseDeTest() },
    });
    try {
      const sansSession = await visiteur.request.get(`${testInfo.project.use.baseURL}/api/recaps/${mois}`);
      expect(sansSession.status()).toBe(401);
    } finally {
      await visiteur.close();
    }
  } finally {
    for (const session of [adminSession, athleteSession, autreSession, coachSession]) {
      await session.contexte.close();
    }
  }
});

test('le second facteur TOTP est exigé à la connexion et un faux code est refusé', async ({ browser }, testInfo) => {
  testInfo.setTimeout(180_000);
  const suffixe = randomBytes(3).toString('hex');
  const compte: CompteTest = {
    pseudo: `test-2fa-${suffixe}`,
    courriel: `test-2fa-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const session = await ouvrir(browser, testInfo);
  try {
    await inscrire(session.page, compte);
    await session.page.goto('/mon-espace/securite');
    const secondFacteur = session.page.getByRole('region', { name: 'Second facteur' });
    await secondFacteur.getByLabel('Mot de passe actuel').fill(compte.motDePasse);
    await secondFacteur.getByRole('button', { name: 'Préparer' }).click();
    const secret = (await secondFacteur.locator('code').first().textContent())?.trim() ?? '';
    expect(secret.length).toBeGreaterThan(10);
    let codeActivation = codeTotp(secret, new Date());
    const champCode = secondFacteur.getByLabel('Code', { exact: true });
    await champCode.fill(codeActivation);
    // Sur téléphone, le bouton peut être hors champ : Entrée envoie le formulaire.
    await champCode.press('Enter');
    const actif = session.page.getByRole('status').filter({ hasText: 'Le second facteur est actif.' });
    try {
      await expect(actif).toBeVisible({ timeout: 8_000 });
    } catch {
      codeActivation = await attendreNouveauCode(secret, codeActivation);
      await champCode.fill(codeActivation);
      await champCode.press('Enter');
      await expect(actif).toBeVisible();
    }

    await seDeconnecter(session.page);
    await session.page.goto('/compte/connexion');
    await session.page.getByLabel('Courriel').fill(compte.courriel);
    await session.page.getByLabel('Mot de passe').fill(compte.motDePasse);
    await session.page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(session.page.getByLabel('Code d’authentification')).toBeVisible();
    await session.page.getByLabel('Code d’authentification').fill('000000');
    await session.page.getByRole('button', { name: 'Confirmer et se connecter' }).click();
    await expect(session.page.getByRole('main').locator('form').getByRole('alert')).toBeVisible();
    await expect(session.page).toHaveURL(/\/compte\/connexion/);

    const codeConnexion = await attendreNouveauCode(secret, codeActivation);
    await session.page.getByLabel('Code d’authentification').fill(codeConnexion);
    await session.page.getByRole('button', { name: 'Confirmer et se connecter' }).click();
    await expect(session.page).toHaveURL(/\/mon-espace/);
    await session.page.goto('/mon-espace/intelligence');
    await expect(session.page.getByRole('heading', { level: 1 })).toHaveText('Intelligence d’entraînement');
  } finally {
    await session.contexte.close();
  }
});
