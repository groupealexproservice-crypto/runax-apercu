import { randomBytes, randomInt } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';

/**
 * Parcours des comptes, du journal, de la communauté et des plans enregistrés. Les comptes sont des comptes de test :
 * courriels sur le domaine réservé .test, pseudos préfixés par « test- » ou « admin- ».
 * Les mots de passe sont générés à chaque série et ne sont jamais écrits dans le code.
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

const PAGES_PUBLIQUES_COMPTE = ['/compte/inscription', '/compte/connexion'] as const;

function nouveauMotDePasse(): string {
  return randomBytes(12).toString('base64url');
}

/** Adresse distincte par navigateur de test : les limites de tentatives ne se mélangent pas entre comptes. */
function adresseDeTest(): string {
  return `198.51.100.${randomInt(1, 255)}`;
}

/** Date du jour à Montréal, au format AAAA-MM-JJ attendu par le champ de date. */
function aujourdhuiMontreal(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montreal',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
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

/** Premier passage sur un nouveau navigateur : le bandeau de témoins est affiché et on le refuse. */
async function refuserTemoins(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Tout refuser' }).click();
}

async function verifierAccessibilite(page: Page): Promise<void> {
  // Après une navigation côté client (action de formulaire), on attend le titre de la page avant l'analyse.
  await expect(page).toHaveTitle(/RUNAX/);
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(resultat.violations.map((violation) => violation.id)).toEqual([]);
}

async function inscrire(page: Page, compte: CompteTest): Promise<void> {
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await page.getByLabel('Pseudo public').fill(compte.pseudo);
  await page.getByLabel('Courriel').fill(compte.courriel);
  await page.getByLabel('Mot de passe').fill(compte.motDePasse);
  await page.getByLabel(/ai 14 ans ou plus/).check();
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}

/** Saisit une sortie de 10,2 km en 52:30 (allure attendue : 5:09 /km) et renvoie son identifiant. */
async function creerSortie(page: Page, titre: string): Promise<string> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date de la sortie').fill(aujourdhuiMontreal());
  await page.getByLabel('Type de sortie').selectOption('longue');
  await page.getByLabel('Titre (facultatif)').fill(titre);
  await page.getByLabel('Distance (km)').fill('10,2');
  await page.getByLabel('Durée').fill('52:30');
  await page.getByLabel('Notes (facultatif)').fill('Donnée de test, sans valeur réelle.');
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  // L'identifiant est un UUID : la page du formulaire (…/nouvelle) ne doit pas satisfaire l'attente.
  await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
  return page.url().split('/').pop() ?? '';
}

test.describe('Comptes : pages publiques', () => {
  for (const chemin of PAGES_PUBLIQUES_COMPTE) {
    test(`${chemin} répond 200 sans violation WCAG 2.2 AA`, async ({ browser }, testInfo) => {
      const session = await ouvrir(browser, testInfo);
      try {
        const reponse = await session.page.goto(chemin);
        expect(reponse?.status()).toBe(200);
        await refuserTemoins(session.page);
        await verifierAccessibilite(session.page);
      } finally {
        await session.contexte.close();
      }
    });
  }

  test('Mon espace est réservé aux personnes connectées', async ({ browser }, testInfo) => {
    const session = await ouvrir(browser, testInfo);
    try {
      await session.page.goto('/mon-espace/sorties');
      await expect(session.page).toHaveURL(/\/compte\/connexion/);
    } finally {
      await session.contexte.close();
    }
  });
});

test('une sortie se partage avec consentement, la communauté réagit, l’administration masque, puis le compte est supprimé', async ({
  browser,
}, testInfo) => {
  const suffixe = randomBytes(3).toString('hex');
  // Un compte administrateur par gabarit et par essai, déclaré dans playwright.config.ts.
  const admin: CompteTest = {
    pseudo: `test-admin-${suffixe}`,
    courriel: `admin-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const membre: CompteTest = {
    pseudo: `test-${suffixe}`,
    courriel: `test-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const autre: CompteTest = {
    pseudo: `test-b-${suffixe}`,
    courriel: `test-b-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const titre = `Sortie de test ${suffixe}`;
  const commentaire = `Bravo, test ${suffixe}.`;

  const membreSession = await ouvrir(browser, testInfo);
  const autreSession = await ouvrir(browser, testInfo);
  const anonymeSession = await ouvrir(browser, testInfo);
  const adminSession = await ouvrir(browser, testInfo);

  try {
    // 1. Le membre crée une sortie : l'allure est calculée à partir de la distance et de la durée.
    await inscrire(membreSession.page, membre);
    const sortieId = await creerSortie(membreSession.page, titre);
    await expect(membreSession.page.getByText(/5:09/).first()).toBeVisible();

    // 2. Le partage vers les membres exige le consentement explicite.
    await membreSession.page.getByLabel('Partagée avec les membres connectés').check();
    await membreSession.page.getByLabel(/Je comprends que le titre/).check();
    await membreSession.page.getByRole('button', { name: 'Enregistrer la visibilité' }).click();
    await expect(membreSession.page.getByRole('status').filter({ hasText: 'Sortie partagée' })).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    // 3. Une personne non connectée ne voit pas la sortie partagée.
    await anonymeSession.page.goto('/communaute');
    await refuserTemoins(anonymeSession.page);
    const reponseAnonyme = await anonymeSession.page.goto(`/communaute/sorties/${sortieId}`);
    expect(reponseAnonyme?.status()).toBe(404);

    // 4. Un autre membre voit la sortie dans le fil, dit bravo, commente et signale.
    await inscrire(autreSession.page, autre);
    await autreSession.page.goto('/communaute');
    await expect(autreSession.page.getByRole('link', { name: titre })).toBeVisible();
    await verifierAccessibilite(autreSession.page);
    await autreSession.page.getByRole('link', { name: titre }).click();
    await expect(autreSession.page).toHaveURL(new RegExp(`/communaute/sorties/${sortieId}$`));

    const bravo = autreSession.page.getByRole('button', { name: 'Dire bravo' });
    await bravo.click();
    await expect(bravo).toHaveAttribute('aria-pressed', 'true');

    await autreSession.page.getByLabel('Votre commentaire').fill(commentaire);
    await autreSession.page.getByRole('button', { name: 'Publier le commentaire' }).click();
    await expect(autreSession.page.getByText(commentaire)).toBeVisible();

    const signalement = autreSession.page.locator('section[aria-labelledby="signaler-titre"] details.signalement');
    await signalement.locator('summary').click();
    await signalement.getByLabel('Raison du signalement').selectOption('spam');
    await signalement.getByRole('button', { name: 'Envoyer le signalement' }).click();
    await expect(signalement.getByRole('status')).toBeVisible();
    await verifierAccessibilite(autreSession.page);

    // Un membre ordinaire n'accède pas à l'administration.
    const reponseMembre = await autreSession.page.goto('/administration/signalements');
    expect(reponseMembre?.status()).toBe(404);
    const reponseJournal = await autreSession.page.goto('/administration/journal');
    expect(reponseJournal?.status()).toBe(404);

    // 5. L'administration voit le signalement et masque le contenu.
    await inscrire(adminSession.page, admin);
    await adminSession.page.goto('/administration/signalements');
    const carte = adminSession.page.locator('article.carte-sortie', { hasText: titre });
    await expect(carte).toBeVisible();
    await carte.getByRole('button', { name: 'Masquer le contenu' }).click();

    await expect
      .poll(async () => {
        await autreSession.page.goto('/communaute');
        return autreSession.page.getByRole('link', { name: titre }).count();
      })
      .toBe(0);
    const reponseMasquee = await autreSession.page.goto(`/communaute/sorties/${sortieId}`);
    expect(reponseMasquee?.status()).toBe(404);

    // Le journal des décisions garde la trace du masquage, sans le titre ni le texte de la sortie.
    await adminSession.page.goto('/administration/journal');
    await expect(adminSession.page.getByRole('heading', { name: 'Journal des décisions' })).toBeVisible();
    await expect(
      adminSession.page.locator('article.carte-sortie', { hasText: 'Contenu masqué' }).first(),
    ).toBeVisible();
    expect(await adminSession.page.innerText('body')).not.toContain(titre);
    await verifierAccessibilite(adminSession.page);

    // 6. L'export ne contient ni mot de passe, ni empreinte, et garde les données de la personne.
    const reponseExport = await membreSession.page.request.get('/mon-espace/export');
    expect(reponseExport.status()).toBe(200);
    const contenuExport = await reponseExport.text();
    expect(contenuExport).toContain(titre);
    expect(contenuExport).not.toContain('motDePasse');
    expect(contenuExport).not.toContain('scrypt$');
    expect(contenuExport).not.toContain(membre.motDePasse);

    // 7. La suppression du compte exige la confirmation écrite, puis la connexion échoue.
    await membreSession.page.goto('/mon-espace/confidentialite');
    await verifierAccessibilite(membreSession.page);
    await membreSession.page.getByLabel(/Écrivez SUPPRIMER/).fill('SUPPRIMER');
    await membreSession.page.getByRole('button', { name: 'Supprimer mon compte' }).click();
    await expect(membreSession.page).toHaveURL(/\/$/);

    await membreSession.page.goto('/compte/connexion');
    await membreSession.page.getByLabel('Courriel').fill(membre.courriel);
    await membreSession.page.getByLabel('Mot de passe').fill(membre.motDePasse);
    await membreSession.page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(membreSession.page.getByRole('alert')).toBeVisible();
    await expect(membreSession.page).toHaveURL(/\/compte\/connexion/);

    // Le journal garde la suppression, sans le courriel ni le pseudo de la personne.
    await adminSession.page.goto('/administration/journal');
    await expect(
      adminSession.page.locator('article.carte-sortie', { hasText: 'Compte supprimé' }).first(),
    ).toBeVisible();
    expect(await adminSession.page.innerText('body')).not.toContain(membre.courriel);
  } finally {
    await membreSession.contexte.close();
    await autreSession.contexte.close();
    await anonymeSession.contexte.close();
    await adminSession.contexte.close();
  }
});

test('un plan d’exemple se garde dans Mon espace, puis se supprime', async ({ browser }, testInfo) => {
  const suffixe = randomBytes(3).toString('hex');
  const membre: CompteTest = {
    pseudo: `test-plan-${suffixe}`,
    courriel: `test-plan-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const titre = '10 km · 8 semaines · 4 jours par semaine';
  const mention = 'Exemple : à valider par un entraîneur avant usage';
  const titreModifie = '10 km · 12 semaines · 4 jours par semaine';

  const anonymeSession = await ouvrir(browser, testInfo);
  const membreSession = await ouvrir(browser, testInfo);
  try {
    // 1. Sans connexion, le plan se génère mais ne peut pas être enregistré.
    await anonymeSession.page.goto('/entrainement/plans');
    await refuserTemoins(anonymeSession.page);
    await anonymeSession.page.getByRole('button', { name: 'Continuer' }).click();
    await anonymeSession.page.getByRole('button', { name: "Générer le plan d'exemple" }).click();
    await expect(anonymeSession.page.getByText(mention).first()).toBeVisible();
    await expect(anonymeSession.page.getByRole('link', { name: 'Connectez-vous' })).toBeVisible();
    await verifierAccessibilite(anonymeSession.page);

    // 2. Une personne connectée enregistre le plan ; la liste l'affiche avec sa mention d'exemple.
    await inscrire(membreSession.page, membre);
    await membreSession.page.goto('/entrainement/plans');
    await membreSession.page.getByRole('button', { name: 'Continuer' }).click();
    await membreSession.page.getByRole('button', { name: "Générer le plan d'exemple" }).click();
    await membreSession.page.getByRole('button', { name: 'Enregistrer dans Mon espace' }).click();
    await expect(
      membreSession.page.getByRole('status').filter({ hasText: 'Plan enregistré dans Mon espace.' }),
    ).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    await membreSession.page.goto('/mon-espace/plans');
    await expect(membreSession.page.getByRole('link', { name: titre })).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    // 3. Le plan ouvert garde sa mention d'exemple.
    await membreSession.page.getByRole('link', { name: titre }).click();
    await expect(membreSession.page.getByText(mention).first()).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    // 4. Le plan se modifie : la durée passe de 8 à 12 semaines, et le titre suit.
    await membreSession.page.getByRole('link', { name: 'Modifier les paramètres' }).click();
    await expect(membreSession.page.getByRole('heading', { name: 'Modifier le plan' })).toBeVisible();
    await verifierAccessibilite(membreSession.page);
    await membreSession.page.getByRole('button', { name: 'Continuer' }).click();
    await membreSession.page.getByLabel(/Durée du plan/).fill('12');
    await membreSession.page.getByRole('button', { name: "Générer le plan d'exemple" }).click();
    await membreSession.page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect(membreSession.page.getByRole('heading', { name: titreModifie })).toBeVisible();
    await expect(membreSession.page.getByText(mention).first()).toBeVisible();

    // 5. La copie garde le contenu et s’ajoute à la liste ; le plan d’origine ne change pas.
    await membreSession.page.getByRole('button', { name: 'Dupliquer ce plan' }).click();
    await expect(membreSession.page.getByRole('heading', { name: `${titreModifie} (copie)` })).toBeVisible();
    await membreSession.page.goto('/mon-espace/plans');
    await expect(membreSession.page.getByRole('link', { name: titreModifie, exact: true })).toBeVisible();
    await expect(membreSession.page.getByRole('link', { name: `${titreModifie} (copie)`, exact: true })).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    // 6. Le calendrier place les séances à partir d’un lundi choisi : le 4 janvier 2027 est un lundi.
    await membreSession.page.getByRole('link', { name: `${titreModifie} (copie)`, exact: true }).click();
    await membreSession.page.getByRole('link', { name: 'Placer dans un calendrier' }).click();
    await membreSession.page.getByLabel('Lundi de la première semaine').fill('2027-01-04');
    await membreSession.page.getByRole('button', { name: 'Afficher le calendrier' }).click();
    await expect(membreSession.page.getByText('La semaine 1 commence le lundi 4 janvier.')).toBeVisible();
    await verifierAccessibilite(membreSession.page);

    // 7. La suppression retire la copie, puis le plan d’origine : la liste finit vide.
    await membreSession.page.getByRole('link', { name: 'Retour au plan' }).click();
    await membreSession.page.locator('summary', { hasText: 'Supprimer ce plan' }).click();
    await membreSession.page.getByRole('button', { name: 'Supprimer définitivement ce plan' }).click();
    await expect(membreSession.page).toHaveURL(/\/mon-espace\/plans$/);
    await membreSession.page.getByRole('link', { name: titreModifie, exact: true }).click();
    await membreSession.page.locator('summary', { hasText: 'Supprimer ce plan' }).click();
    await membreSession.page.getByRole('button', { name: 'Supprimer définitivement ce plan' }).click();
    await expect(membreSession.page).toHaveURL(/\/mon-espace\/plans$/);
    await expect(membreSession.page.getByText('Aucun plan enregistré pour l’instant.')).toBeVisible();
  } finally {
    await anonymeSession.contexte.close();
    await membreSession.contexte.close();
  }
});
