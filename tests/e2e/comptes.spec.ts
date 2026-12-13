import { randomBytes, randomInt } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { attendreCourriel, courrielsPour, lienDe } from './courriels';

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

const PAGES_PUBLIQUES_COMPTE = [
  '/compte/inscription',
  '/compte/connexion',
  '/compte/mot-de-passe-oublie',
  '/compte/reinitialiser',
  '/compte/verifier',
] as const;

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
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}

/**
 * Ouvre le lien de confirmation reçu à l'inscription (capteur SMTP local), puis confirme l'adresse : partager une
 * sortie et commenter l'exigent.
 */
async function confirmerAdresse(page: Page, compte: CompteTest): Promise<void> {
  const message = await attendreCourriel(compte.courriel, '/compte/verifier#jeton=');
  await page.goto(lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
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

test('une sortie se partage avec consentement, la communauté réagit, l’administration masque avec motifs, l’auteur conteste, puis le compte est supprimé', async ({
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
  const explication = `Texte de test ${suffixe} : lien commercial répété.`;
  const contestation = `Texte de test ${suffixe} : ce lien mène au site du club, sans vente.`;
  const reponse = `Texte de test ${suffixe} : contenu rétabli après relecture.`;

  const membreSession = await ouvrir(browser, testInfo);
  const autreSession = await ouvrir(browser, testInfo);
  const anonymeSession = await ouvrir(browser, testInfo);
  const adminSession = await ouvrir(browser, testInfo);

  try {
    // 1. Le membre crée une sortie : l'allure est calculée à partir de la distance et de la durée.
    await inscrire(membreSession.page, membre);
    await confirmerAdresse(membreSession.page, membre);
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
    await confirmerAdresse(autreSession.page, autre);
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

    // 5. L'administration voit le signalement et masque le contenu : la règle enfreinte et l'explication sont exigées.
    await inscrire(adminSession.page, admin);
    await adminSession.page.goto('/administration/signalements');
    const carte = adminSession.page.locator('article.carte-sortie', { hasText: titre });
    await expect(carte).toBeVisible();
    await carte.getByRole('button', { name: 'Masquer le contenu' }).click();
    await expect(carte.getByRole('alert')).toBeVisible();
    await expect(carte.getByText('Choisissez la règle enfreinte.')).toBeVisible();
    await carte.getByLabel('Règle enfreinte (pour masquer)').selectOption('spam');
    await carte.getByLabel('Explication pour l’auteur (pour masquer)').fill(explication);
    await carte.getByRole('button', { name: 'Masquer le contenu' }).click();
    // Le signalement est fermé : la carte l'indique et n'offre plus de décision.
    await expect(carte.getByText(/Contenu masqué le/)).toBeVisible();
    await expect(carte.getByRole('button', { name: 'Masquer le contenu' })).toHaveCount(0);

    await expect
      .poll(async () => {
        await autreSession.page.goto('/communaute');
        return autreSession.page.getByRole('link', { name: titre }).count();
      })
      .toBe(0);
    const reponseMasquee = await autreSession.page.goto(`/communaute/sorties/${sortieId}`);
    expect(reponseMasquee?.status()).toBe(404);

    // La personne qui a signalé suit son signalement dans Mon espace, sans lire l'explication adressée à l'auteur.
    await autreSession.page.goto('/mon-espace/moderation');
    const signalements = autreSession.page.locator('section[aria-labelledby="signalements-titre"]');
    await expect(signalements.getByRole('cell', { name: 'Contenu retiré par l’équipe' })).toBeVisible();
    expect(await autreSession.page.innerText('body')).not.toContain(explication);
    await verifierAccessibilite(autreSession.page);

    // 5 bis. L'auteur lit l'exposé des motifs (règle, explication, décision humaine) et conteste.
    await membreSession.page.goto('/mon-espace');
    await membreSession.page.getByRole('link', { name: 'Lire la décision et la contester' }).click();
    await expect(membreSession.page).toHaveURL(/\/mon-espace\/moderation$/);
    const decision = membreSession.page.locator('section[aria-labelledby="decisions-titre"] article.carte-sortie', {
      hasText: titre,
    });
    await expect(decision.getByText('Ni spam ni publicité')).toBeVisible();
    await expect(decision.getByText(explication)).toBeVisible();
    await expect(decision.getByText(/sans outil automatisé/)).toBeVisible();
    expect(await membreSession.page.innerText('body')).not.toContain(autre.pseudo);
    await verifierAccessibilite(membreSession.page);
    await decision.getByText('Contester cette décision', { exact: true }).click();
    await decision.getByLabel('Pourquoi contestez-vous cette décision ?').fill(contestation);
    await decision.getByRole('button', { name: 'Envoyer la contestation' }).click();
    await expect(decision.getByText('Contestation en cours d’examen')).toBeVisible();
    await expect(decision.getByText(contestation)).toBeVisible();
    await expect(decision.getByRole('button', { name: 'Envoyer la contestation' })).toHaveCount(0);

    // L'équipe accepte la contestation : la décision est levée et la sortie revient dans le fil.
    await adminSession.page.goto('/administration/contestations');
    const aExaminer = adminSession.page.locator('article.carte-sortie', { hasText: titre });
    await expect(aExaminer.getByText(contestation)).toBeVisible();
    await verifierAccessibilite(adminSession.page);
    await aExaminer.getByLabel('Accepter : lever la décision et rétablir le contenu').check();
    await aExaminer.getByLabel('Réponse à l’auteur').fill(reponse);
    await aExaminer.getByRole('button', { name: 'Enregistrer la réponse' }).click();
    // La contestation a reçu sa réponse : elle quitte la liste à examiner.
    await expect(aExaminer).toHaveCount(0);

    await expect
      .poll(async () => {
        await autreSession.page.goto('/communaute');
        return autreSession.page.getByRole('link', { name: titre }).count();
      })
      .toBe(1);
    await membreSession.page.reload();
    await expect(decision.getByText('Contestation acceptée : décision levée')).toBeVisible();
    await expect(decision.getByText(reponse)).toBeVisible();
    await autreSession.page.goto('/mon-espace/moderation');
    await expect(signalements.getByRole('cell', { name: 'Contenu retiré, puis rétabli après réexamen' })).toBeVisible();
    expect(await autreSession.page.innerText('body')).not.toContain(contestation);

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

test('l’adresse se confirme par courriel, le mot de passe oublié se réinitialise, puis se change depuis Mon espace', async ({
  browser,
}, testInfo) => {
  const suffixe = randomBytes(3).toString('hex');
  const membre: CompteTest = {
    pseudo: `test-sec-${suffixe}`,
    courriel: `test-sec-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const nouveau = nouveauMotDePasse();
  const dernier = nouveauMotDePasse();

  const premiereSession = await ouvrir(browser, testInfo);
  const secondeSession = await ouvrir(browser, testInfo);
  try {
    // 1. Après l'inscription, Mon espace demande de confirmer l'adresse ; le courriel porte un lien à usage unique.
    await inscrire(premiereSession.page, membre);
    await expect(premiereSession.page.getByText('Confirmez votre adresse courriel')).toBeVisible();
    const confirmation = await attendreCourriel(membre.courriel, '/compte/verifier#jeton=');
    expect(confirmation.sujet).toBe('Confirmez votre adresse courriel RUNAX');
    await premiereSession.page.goto(lienDe(confirmation, '/compte/verifier'));
    // Le jeton quitte la barre d'adresse dès la lecture de la page.
    await expect(premiereSession.page).not.toHaveURL(/jeton=/);
    await verifierAccessibilite(premiereSession.page);
    await premiereSession.page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
    await expect(premiereSession.page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
    await premiereSession.page.goto('/mon-espace');
    await expect(premiereSession.page.getByText('Confirmez votre adresse courriel')).toHaveCount(0);

    // 2. Mot de passe oublié : même réponse pour une adresse inconnue et pour l'adresse du compte.
    await secondeSession.page.goto('/compte/connexion');
    await refuserTemoins(secondeSession.page);
    await secondeSession.page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
    await expect(secondeSession.page).toHaveURL(/\/compte\/mot-de-passe-oublie$/);
    await secondeSession.page.getByLabel('Courriel du compte').fill(`inconnu-${suffixe}@example.test`);
    await secondeSession.page.getByRole('button', { name: 'Recevoir un lien' }).click();
    const reponseInconnue = await secondeSession.page.getByRole('status').innerText();
    await secondeSession.page.getByLabel('Courriel du compte').fill(membre.courriel);
    await secondeSession.page.getByRole('button', { name: 'Recevoir un lien' }).click();
    await expect(secondeSession.page.getByRole('status')).toHaveText(reponseInconnue);
    expect(reponseInconnue).toContain('Si un compte existe pour cette adresse');
    await verifierAccessibilite(secondeSession.page);

    // 3. Le lien reçu permet de choisir un nouveau mot de passe ; toutes les sessions sont fermées.
    const reinitialisation = await attendreCourriel(membre.courriel, '/compte/reinitialiser#jeton=');
    expect(reinitialisation.sujet).toBe('Réinitialiser votre mot de passe RUNAX');
    const lien = lienDe(reinitialisation, '/compte/reinitialiser');
    await secondeSession.page.goto(lien);
    await expect(secondeSession.page).not.toHaveURL(/jeton=/);
    await verifierAccessibilite(secondeSession.page);
    await secondeSession.page.getByLabel('Nouveau mot de passe', { exact: true }).fill(nouveau);
    await secondeSession.page.getByLabel('Confirmez le nouveau mot de passe').fill(nouveau);
    await secondeSession.page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(secondeSession.page).toHaveURL(/\/compte\/connexion\?reinitialise=1$/);
    await expect(secondeSession.page.getByRole('status').filter({ hasText: 'Mot de passe enregistré' })).toBeVisible();

    await premiereSession.page.goto('/mon-espace');
    await expect(premiereSession.page).toHaveURL(/\/compte\/connexion/);

    // 4. La notification de changement arrive, sans le mot de passe ; le lien ne sert pas deux fois.
    const notification = await attendreCourriel(membre.courriel, 'a été modifié');
    expect(notification.sujet).toBe('Votre mot de passe RUNAX a été modifié');
    expect(notification.texte).not.toContain(nouveau);
    await secondeSession.page.goto(lien);
    await secondeSession.page.getByLabel('Nouveau mot de passe', { exact: true }).fill(dernier);
    await secondeSession.page.getByLabel('Confirmez le nouveau mot de passe').fill(dernier);
    await secondeSession.page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(
      secondeSession.page.getByRole('alert').filter({ hasText: 'Ce lien n’est plus valable' }),
    ).toBeVisible();

    // 5. Connexion avec le nouveau mot de passe, puis changement depuis Mon espace : cet appareil reste connecté.
    await secondeSession.page.goto('/compte/connexion');
    await secondeSession.page.getByLabel('Courriel').fill(membre.courriel);
    await secondeSession.page.getByLabel('Mot de passe').fill(nouveau);
    await secondeSession.page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(secondeSession.page).toHaveURL(/\/mon-espace$/);
    await secondeSession.page.goto('/mon-espace/securite');
    await expect(secondeSession.page.getByText(/Adresse confirmée le/)).toBeVisible();
    await verifierAccessibilite(secondeSession.page);
    await secondeSession.page.getByLabel('Mot de passe actuel').fill(nouveau);
    await secondeSession.page.getByLabel('Nouveau mot de passe', { exact: true }).fill(dernier);
    await secondeSession.page.getByLabel('Confirmez le nouveau mot de passe').fill(dernier);
    await secondeSession.page.getByRole('button', { name: 'Changer le mot de passe' }).click();
    await expect(secondeSession.page.getByRole('status').filter({ hasText: 'Mot de passe modifié' })).toBeVisible();
    await secondeSession.page.goto('/mon-espace');
    await expect(secondeSession.page).toHaveURL(/\/mon-espace$/);
    await expect.poll(async () => (await courrielsPour(membre.courriel)).length).toBe(4);

    // 6. La langue des courriels se règle : le prochain courriel part en anglais.
    await secondeSession.page.goto('/mon-espace/securite');
    await secondeSession.page.getByLabel('Langue des courriels du compte').selectOption('en');
    await secondeSession.page.getByRole('button', { name: 'Enregistrer la langue' }).click();
    await expect(secondeSession.page.getByRole('status').filter({ hasText: 'Langue des courriels' })).toBeVisible();
    await secondeSession.page.goto('/compte/mot-de-passe-oublie');
    await secondeSession.page.getByLabel('Courriel du compte').fill(membre.courriel);
    await secondeSession.page.getByRole('button', { name: 'Recevoir un lien' }).click();
    const enAnglais = await attendreCourriel(membre.courriel, '/compte/reinitialiser#jeton=', 2);
    expect(enAnglais.sujet).toBe('Reset your RUNAX password');
  } finally {
    await premiereSession.contexte.close();
    await secondeSession.contexte.close();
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

test('l’équipe supprime un compte à la place de la personne : recherche exacte, pseudo retapé, trace au journal', async ({
  browser,
}, testInfo) => {
  const suffixe = randomBytes(3).toString('hex');
  const admin: CompteTest = {
    pseudo: `test-equipe-${suffixe}`,
    courriel: `admin-comptes-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const membre: CompteTest = {
    pseudo: `test-cible-${suffixe}`,
    courriel: `test-cible-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };

  const adminSession = await ouvrir(browser, testInfo);
  const membreSession = await ouvrir(browser, testInfo);
  try {
    await inscrire(membreSession.page, membre);
    await inscrire(adminSession.page, admin);

    // 1. Hors de l'équipe, la page n'existe pas.
    const reponse = await membreSession.page.goto('/administration/comptes');
    expect(reponse?.status()).toBe(404);
    await expect(membreSession.page.getByLabel('Pseudo ou adresse courriel du compte')).toHaveCount(0);

    // 2. Recherche exacte : une saisie partielle ne trouve rien ; l'adresse entière trouve le compte, sans l'afficher.
    const page = adminSession.page;
    await page.goto('/administration/comptes');
    await verifierAccessibilite(page);
    await page.getByLabel('Pseudo ou adresse courriel du compte').fill(membre.pseudo.slice(0, -2));
    await page.getByRole('button', { name: 'Chercher le compte' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Aucun compte ne correspond exactement' })).toBeVisible();
    await page.getByLabel('Pseudo ou adresse courriel du compte').fill(membre.courriel.toUpperCase());
    await page.getByRole('button', { name: 'Chercher le compte' }).click();
    const fiche = page.locator('section.carte-sortie');
    await expect(fiche.getByRole('heading', { name: `Compte trouvé : ${membre.pseudo}` })).toBeVisible();
    await expect(fiche).toContainText('Pays déclaré : CA-QC');
    expect(await fiche.innerText()).not.toContain('example.test');
    await verifierAccessibilite(page);

    // 3. Un pseudo retapé qui ne correspond pas, ou la case du registre non cochée : rien n'est supprimé.
    await page.getByLabel('Retapez le pseudo du compte pour confirmer').fill('test-autre-compte');
    await page.getByLabel(/consignés dans le registre des demandes/).check();
    await page.getByRole('button', { name: 'Supprimer ce compte' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Le pseudo retapé ne correspond pas' })).toBeVisible();
    await page.getByLabel('Retapez le pseudo du compte pour confirmer').fill(membre.pseudo);
    await page.getByLabel(/consignés dans le registre des demandes/).uncheck();
    await page.getByRole('button', { name: 'Supprimer ce compte' }).click();
    await expect(page.getByText('Confirmez que la demande et son motif sont consignés')).toBeVisible();
    await membreSession.page.goto('/mon-espace');
    await expect(membreSession.page).toHaveURL(/\/mon-espace$/);

    // 4. Pseudo retapé et case cochée : le compte est supprimé.
    await page.getByLabel('Retapez le pseudo du compte pour confirmer').fill(membre.pseudo);
    await page.getByLabel(/consignés dans le registre des demandes/).check();
    await page.getByRole('button', { name: 'Supprimer ce compte' }).click();
    await expect(page).toHaveURL(/\/administration\/comptes\?avis=compte-supprime$/);
    await expect(page.getByRole('status').filter({ hasText: 'Compte supprimé.' })).toBeVisible();
    await verifierAccessibilite(page);

    // 5. La session de la personne est fermée et la connexion échoue.
    await membreSession.page.goto('/mon-espace');
    await expect(membreSession.page).toHaveURL(/\/compte\/connexion/);
    await membreSession.page.getByLabel('Courriel').fill(membre.courriel);
    await membreSession.page.getByLabel('Mot de passe').fill(membre.motDePasse);
    await membreSession.page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(membreSession.page.getByRole('alert')).toBeVisible();
    await expect(membreSession.page).toHaveURL(/\/compte\/connexion/);

    // 6. Le journal garde la suppression au nom de l'équipe, sans le courriel ni le pseudo de la personne.
    await page.goto('/administration/journal');
    await expect(
      page.locator('article.carte-sortie', { hasText: 'Compte supprimé' }).filter({ hasText: 'Équipe RUNAX' }).first(),
    ).toBeVisible();
    const journal = await page.innerText('body');
    expect(journal).not.toContain(membre.courriel);
    expect(journal).not.toContain(membre.pseudo);

    // 7. Un compte de l'équipe ne se supprime pas depuis cette page.
    await page.goto('/administration/comptes');
    await page.getByLabel('Pseudo ou adresse courriel du compte').fill(admin.pseudo);
    await page.getByRole('button', { name: 'Chercher le compte' }).click();
    await expect(page.getByText('Ce compte fait partie de l’équipe.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Supprimer ce compte' })).toHaveCount(0);
  } finally {
    await adminSession.contexte.close();
    await membreSession.contexte.close();
  }
});
