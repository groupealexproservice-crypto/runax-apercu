import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { refuserTemoins } from './controles';
import { ouvrirMembre, pseudoDeTest } from './membres';

/** Les accès directs doivent produire une vraie page de refus, jamais une page blanche ou une fuite du contenu. */
async function verifierRefus(page: Page, chemin: string): Promise<void> {
  const reponse = await page.goto(chemin);
  expect(reponse?.status(), chemin).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await expect(page.getByRole('main').getByRole('link', { name: "Retour à l'accueil" })).toBeVisible();
}

function carte(page: Page, titre: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: titre, exact: true }) });
}

async function intelligenceDepuisTableau(page: Page): Promise<void> {
  await page.goto('/mon-espace');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Bonjour/);
  const lien = page.getByRole('main').locator('a.btn[href="/mon-espace/intelligence"]');
  await expect(lien).toHaveText('Intelligence');
  await lien.click();
  await expect(page).toHaveURL(/\/mon-espace\/intelligence$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Intelligence d’entraînement');
}

async function verifierIndisponibles(page: Page): Promise<void> {
  await expect(carte(page, 'Score de progression')).toContainText(/Pas encore assez de séances/);
  await expect(carte(page, 'Indice de récupération')).toContainText(/Indice indisponible/);
  await expect(carte(page, 'Estimation de course')).toContainText(/Pas encore d’effort autorisé/);
  await expect(carte(page, 'Mémoire du coach')).toContainText('Aucune question enregistrée.');
}

test('une session est nécessaire, puis le tableau de bord ouvre l’intelligence sans inventer de résultat', async ({
  page,
  context,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  // Identité réseau fictive réservée aux parcours, stable pendant les deux tentatives.
  // Évite de partager la limite par IP avec les autres tests parallèles, sans changer les limites du serveur.
  const ip = 10 + (testInfo.project.name === 'mobile' ? 20 : 0) + testInfo.retry;
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `192.0.2.${ip}` });
  const compte = pseudoDeTest('int-auth');
  const courriel = compte + '@example.test';
  const motDePasse = randomBytes(18).toString('base64url');

  await page.goto('/mon-espace/intelligence');
  await expect(page).toHaveURL(/\/compte\/connexion\?/);
  expect(new URL(page.url()).searchParams.get('suite')).toBe('/mon-espace/intelligence');
  await refuserTemoins(page);
  await page.goto('/compte/inscription');
  await page.getByLabel('Pseudo public').fill(compte);
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill(motDePasse);
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);

  // Une nouvelle session (aucun cookie) : mot de passe erroné refuse l'accès, le bon restitue la destination.
  await context.clearCookies();
  await page.goto('/mon-espace/intelligence');
  await expect(page).toHaveURL(/\/compte\/connexion\?/);
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill('mot-de-passe-errone');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  const erreurConnexion = page.getByRole('main').locator('form').getByRole('alert');
  await expect(erreurConnexion).toHaveText('Courriel ou mot de passe incorrect.');
  await expect(page).toHaveURL(/\/compte\/connexion/);
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeEnabled();
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  try {
    await expect(page).toHaveURL(/\/mon-espace\/intelligence$/);
  } catch (erreur) {
    // En cas d'échec réel, joindre le message du formulaire, pas celui du route-announcer ni les identifiants.
    await testInfo.attach('connexion-message', {
      body: (await erreurConnexion.allTextContents()).join('\n'),
      contentType: 'text/plain',
    });
    throw erreur;
  }
  await intelligenceDepuisTableau(page);
  await verifierIndisponibles(page);
});

test('journal, mémoire du coach déterministe et refus d’accès restent propres à chaque membre', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const a = await ouvrirMembre(browser, testInfo, 'int-a');
  const b = await ouvrirMembre(browser, testInfo, 'int-b');
  const suffixe = randomBytes(3).toString('hex');
  const titre = 'Sortie fictive privée ' + suffixe;
  const question = 'Dernière sortie, repère ' + suffixe + ' ?';

  try {
    await intelligenceDepuisTableau(a.page);
    await verifierIndisponibles(a.page);
    // Le formulaire prohibe les questions vides, sans créer de trace.
    await a.page.getByRole('button', { name: 'Demander', exact: true }).click();
    const erreurCoach = carte(a.page, 'Coach déterministe').getByRole('alert');
    await expect(erreurCoach).toHaveText('La question doit contenir entre 1 et 400 caractères.');
    await expect(carte(a.page, 'Mémoire du coach')).toContainText('Aucune question enregistrée.');

    // Créer une vraie séance privée via le formulaire, pas via un dépôt de données ou une réponse réseau mockée.
    await a.page.goto('/mon-espace/sorties/nouvelle');
    await a.page.getByLabel('Titre').fill(titre);
    await a.page.getByLabel('Distance (km)').fill('5,5');
    await a.page.getByLabel('Durée', { exact: true }).fill('30:00');
    await a.page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(a.page.getByRole('heading', { level: 1 })).toHaveText(titre);
    const cheminSortie = new URL(a.page.url()).pathname;

    await intelligenceDepuisTableau(a.page);
    await expect(carte(a.page, 'Athlète numérique')).toContainText(
      /(?:^|\D)1\s+séances?\s+autorisées?,\s+5,5\s+km connus/,
    );
    await expect(carte(a.page, 'Hub de données')).toContainText(/(?:^|\D)1\s+séances?\s+lues?\b/);
    // Une sortie sans consentement de récupération ni bilan ne devient pas un indice récupéré.
    await expect(carte(a.page, 'Indice de récupération')).toContainText(/Indice indisponible/);
    await expect(carte(a.page, 'Score de progression')).toContainText(/Pas encore assez de séances/);

    await a.page.getByLabel('Votre question').fill(question);
    await a.page.getByRole('button', { name: 'Demander', exact: true }).click();
    await expect(a.page.getByRole('status').filter({ hasText: 'Réponse enregistrée' })).toBeVisible();
    const memoire = carte(a.page, 'Mémoire du coach');
    await expect(memoire).toContainText(question);
    await expect(memoire).toContainText(/Dernière sortie autorisée\s*:\s+.*,\s+5,5\s+km\b/);

    // Second navigateur indépendant : aucun résultat calculé ni historique importé du premier.
    await intelligenceDepuisTableau(b.page);
    await verifierIndisponibles(b.page);
    await expect(carte(b.page, 'Hub de données')).toContainText(/(?:^|\D)0\s+séances?\s+lues?\b/);
    await expect(b.page.getByText(question, { exact: true })).toHaveCount(0);
    await expect(b.page.getByText(titre, { exact: true })).toHaveCount(0);

    // Refus explicites, y compris l'accueil administration (correctif de rendu réservé au pôle A).
    for (const chemin of [cheminSortie, '/mon-espace/coach', '/administration', '/administration/coachs']) {
      await verifierRefus(b.page, chemin);
      await expect(b.page.getByText(titre, { exact: true })).toHaveCount(0);
    }

    // Effacer la mémoire est effectif après rechargement ; la séance reste au journal.
    await expect(a.page.getByRole('button', { name: 'Effacer la mémoire' })).toBeVisible();
    await a.page.getByRole('button', { name: 'Effacer la mémoire' }).click();
    await expect(memoire).toContainText('Aucune question enregistrée.');
    await a.page.reload();
    await expect(memoire).toContainText('Aucune question enregistrée.');
    await expect(carte(a.page, 'Hub de données')).toContainText(/(?:^|\D)1\s+séances?\s+lues?\b/);
  } finally {
    await Promise.all([a.contexte.close(), b.contexte.close()]);
  }
});
