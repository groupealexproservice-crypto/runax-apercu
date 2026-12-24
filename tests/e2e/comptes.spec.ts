import { randomBytes, randomInt } from 'node:crypto';
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { refuserTemoins, verifierAccessibilite } from './controles';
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

/** Pages ouvertes par le lien d'un courriel : son jeton est lu dans le navigateur, jamais envoyé avec l'adresse. */
const PAGES_OUVERTES_PAR_UN_LIEN = [
  '/compte/reinitialiser',
  '/compte/verifier',
  '/compte/changer-adresse',
  '/compte/retablir-adresse',
] as const;

const PAGES_PUBLIQUES_COMPTE = [
  '/compte/inscription',
  '/compte/connexion',
  '/compte/mot-de-passe-oublie',
  ...PAGES_OUVERTES_PAR_UN_LIEN,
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

async function ouvrir(browser: Browser, testInfo: TestInfo, options?: BrowserContextOptions): Promise<Session> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    ...options,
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

  for (const javaScriptEnabled of [false, true]) {
    const titre = javaScriptEnabled
      ? 'avec JavaScript, l’avis réservé aux navigateurs sans JavaScript ne décale pas la page'
      : 'sans JavaScript, la page ouverte par un lien reçu le dit, au-dessus de son formulaire';
    test(titre, async ({ browser }, testInfo) => {
      const { contexte, page } = await ouvrir(browser, testInfo, { javaScriptEnabled });
      try {
        for (const chemin of PAGES_OUVERTES_PAR_UN_LIEN) {
          await page.goto(chemin);
          const avis = page.locator('main .pile > noscript > p');
          await expect(avis).toHaveCount(javaScriptEnabled ? 0 : 1);
          if (!javaScriptEnabled) await expect(avis).toContainText('Cette page a besoin de JavaScript');
          // Écart entre le premier bloc et l'avis s'il est affiché, sinon le début de la zone. Le conteneur ne peut pas
          // servir de repère : la marge de son premier bloc le déplace avec lui.
          const ecart = await page.locator('main .pile').evaluate((pile) => {
            const bloc = pile.querySelector(':scope > :not(noscript)')!.getBoundingClientRect();
            const avis = pile.querySelector('noscript > p')?.getBoundingClientRect().bottom;
            const zone = pile.parentElement!;
            const debut = zone.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(zone).paddingTop);
            return bloc.top - (avis ?? debut);
          });
          // Au demi-pixel près.
          expect(ecart, chemin).toBeCloseTo(javaScriptEnabled ? 0 : 16, 0);
        }
      } finally {
        await contexte.close();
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
  testInfo.setTimeout(120_000);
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
    await expect(autreSession.page.getByText('0 bravo reçu', { exact: true })).toBeVisible();
    await bravo.click();
    await expect(bravo).toHaveAttribute('aria-pressed', 'true');
    await expect(autreSession.page.getByText('1 bravo reçu', { exact: true })).toBeVisible();

    await autreSession.page.getByLabel('Votre commentaire').fill(commentaire);
    await autreSession.page.getByRole('button', { name: 'Publier le commentaire' }).click();
    await expect(autreSession.page.getByRole('status').filter({ hasText: 'Commentaire publié.' })).toBeVisible();
    await expect(autreSession.page.getByText(commentaire)).toBeVisible();
    // La date suit le pseudo, sans être rejetée au bord droit de la carte.
    const entete = autreSession.page.locator('.commentaire__entete');
    const pseudoAffiche = await entete.locator('strong').boundingBox();
    const dateAffichee = await entete.locator('time').boundingBox();
    expect(dateAffichee!.x - pseudoAffiche!.x - pseudoAffiche!.width).toBeLessThan(40);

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
    await confirmerAdresse(adminSession.page, admin);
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
    // Le délai est donné à l'heure près, avec son fuseau : un jour seul pourrait en promettre davantage.
    await expect(
      decision.getByText(
        /^Vous pouvez contester cette décision jusqu’au \d{1,2}(?:er)? [a-zéû]+ \d{4} à \d{2}\sh\s\d{2} \(heure de Montréal\)\.$/,
      ),
    ).toBeVisible();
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
  testInfo.setTimeout(120_000);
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
    expect(confirmation.sujet).toBe('Confirmez votre adresse courriel BENEX ATHLETIC');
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
    expect(reinitialisation.sujet).toBe('Réinitialiser votre mot de passe BENEX ATHLETIC');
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
    expect(notification.sujet).toBe('Votre mot de passe BENEX ATHLETIC a été modifié');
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
    // La page compte deux champs « Mot de passe actuel » (adresse et mot de passe) : chaque formulaire porte le nom
    // de son titre.
    const formulaireMotDePasse = secondeSession.page.getByRole('form', { name: 'Mot de passe', exact: true });
    await formulaireMotDePasse.getByLabel('Mot de passe actuel').fill(nouveau);
    await formulaireMotDePasse.getByLabel('Nouveau mot de passe', { exact: true }).fill(dernier);
    await formulaireMotDePasse.getByLabel('Confirmez le nouveau mot de passe').fill(dernier);
    await formulaireMotDePasse.getByRole('button', { name: 'Changer le mot de passe' }).click();
    await expect(secondeSession.page.getByRole('status').filter({ hasText: 'Mot de passe modifié' })).toBeVisible();
    await secondeSession.page.goto('/mon-espace');
    await expect(secondeSession.page).toHaveURL(/\/mon-espace$/);
    await expect.poll(async () => (await courrielsPour(membre.courriel)).length).toBe(4);

    // 6. La langue des courriels se règle : le prochain courriel part en anglais.
    await secondeSession.page.goto('/mon-espace/securite');
    await secondeSession.page.getByLabel('Langue des courriels du compte').selectOption('en');
    await secondeSession.page.getByRole('button', { name: 'Enregistrer la langue' }).click();
    await expect(secondeSession.page.getByRole('status').filter({ hasText: 'Langue des courriels' })).toBeVisible();
    // La liste montre la langue enregistrée, pas celle du premier affichage.
    await expect(secondeSession.page.getByLabel('Langue des courriels du compte')).toHaveValue('en');
    await secondeSession.page.goto('/compte/mot-de-passe-oublie');
    await secondeSession.page.getByLabel('Courriel du compte').fill(membre.courriel);
    await secondeSession.page.getByRole('button', { name: 'Recevoir un lien' }).click();
    const enAnglais = await attendreCourriel(membre.courriel, '/compte/reinitialiser#jeton=', 2);
    expect(enAnglais.sujet).toBe('Reset your BENEX ATHLETIC password');
  } finally {
    await premiereSession.contexte.close();
    await secondeSession.contexte.close();
  }
});

test('l’adresse se change depuis Mon espace et se confirme à la nouvelle adresse ; l’ancienne la rétablit par « Ce n’était pas moi »', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const suffixe = randomBytes(3).toString('hex');
  const membre: CompteTest = {
    pseudo: `test-adr-${suffixe}`,
    courriel: `test-adr-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const nouvelleAdresse = `test-adr-nouvelle-${suffixe}@example.test`;
  const motDePasseRetabli = nouveauMotDePasse();

  const session = await ouvrir(browser, testInfo);
  const autreAppareil = await ouvrir(browser, testInfo);
  try {
    await inscrire(session.page, membre);
    await confirmerAdresse(session.page, membre);

    // 1. Demande depuis Sécurité, avec le mot de passe actuel : le compte garde son adresse jusqu'à la confirmation.
    await session.page.goto('/mon-espace/securite');
    const formulaireAdresse = session.page.getByRole('form', { name: 'Changer d’adresse' });
    await formulaireAdresse.getByLabel('Nouvelle adresse courriel').fill(nouvelleAdresse);
    await formulaireAdresse.getByLabel('Mot de passe actuel').fill(membre.motDePasse);
    await formulaireAdresse.getByRole('button', { name: 'Recevoir un lien à cette adresse' }).click();
    await expect(
      session.page.getByRole('status').filter({ hasText: 'Un lien de confirmation part vers' }),
    ).toBeVisible();
    await session.page.goto('/mon-espace/securite');
    await expect(session.page.locator('p.adresse-courriel')).toHaveText(membre.courriel);
    await expect(session.page.getByText('Changement d’adresse en attente.')).toBeVisible();
    await verifierAccessibilite(session.page);

    // 2. Le lien arrive à la nouvelle adresse ; la confirmation se fait par un bouton, et cet appareil reste connecté.
    const confirmation = await attendreCourriel(nouvelleAdresse, '/compte/changer-adresse#jeton=');
    expect(confirmation.sujet).toBe('Confirmez la nouvelle adresse de votre compte BENEX ATHLETIC');
    await session.page.goto(lienDe(confirmation, '/compte/changer-adresse'));
    await expect(session.page).not.toHaveURL(/jeton=/);
    await verifierAccessibilite(session.page);
    await session.page.getByRole('button', { name: 'Confirmer ma nouvelle adresse' }).click();
    await expect(session.page.getByRole('status').filter({ hasText: 'Nouvelle adresse confirmée' })).toBeVisible();
    await session.page.goto('/mon-espace/securite');
    await expect(session.page.locator('p.adresse-courriel')).toHaveText(nouvelleAdresse);
    await expect(session.page.getByText('Changement d’adresse en attente.')).toHaveCount(0);

    // 3. L'avis part vers l'ancienne adresse, sans la nouvelle, avec le lien « Ce n'était pas moi ».
    const avis = await attendreCourriel(membre.courriel, '/compte/retablir-adresse#jeton=');
    expect(avis.sujet).toBe('L’adresse courriel de votre compte BENEX ATHLETIC a été changée');
    expect(avis.texte).not.toContain(nouvelleAdresse);
    expect(avis.texte).toContain('valable 7 jours');

    // 4. Depuis un autre appareil, l'ancienne adresse est rétablie avec un nouveau mot de passe ; toutes les sessions
    //    sont fermées, y compris celle qui a fait le changement.
    const lienRetablissement = lienDe(avis, '/compte/retablir-adresse');
    await autreAppareil.page.goto(lienRetablissement);
    await refuserTemoins(autreAppareil.page);
    await expect(autreAppareil.page).not.toHaveURL(/jeton=/);
    await verifierAccessibilite(autreAppareil.page);
    await autreAppareil.page.getByLabel('Nouveau mot de passe', { exact: true }).fill(motDePasseRetabli);
    await autreAppareil.page.getByLabel('Confirmez le nouveau mot de passe').fill(motDePasseRetabli);
    await autreAppareil.page.getByRole('button', { name: 'Rétablir mon adresse' }).click();
    await expect(autreAppareil.page).toHaveURL(/\/compte\/connexion\?retabli=1$/);
    await expect(autreAppareil.page.getByRole('status').filter({ hasText: 'Adresse rétablie' })).toBeVisible();
    await verifierAccessibilite(autreAppareil.page);
    await session.page.goto('/mon-espace');
    await expect(session.page).toHaveURL(/\/compte\/connexion/);

    // 5. L'adresse remplacée reçoit un avis, sans lien, sans l'adresse rétablie ni aucun mot de passe.
    const avisRemplacee = await attendreCourriel(nouvelleAdresse, 'n’utilise donc plus cette adresse-ci');
    expect(avisRemplacee.sujet).toBe('Votre compte BENEX ATHLETIC n’utilise plus cette adresse');
    expect(avisRemplacee.texte).not.toContain('#jeton=');
    expect(avisRemplacee.texte).not.toContain(membre.courriel);
    expect(avisRemplacee.texte).not.toContain(motDePasseRetabli);

    // 6. Connexion avec l'adresse rétablie et le nouveau mot de passe : l'adresse reste confirmée.
    await autreAppareil.page.getByLabel('Courriel').fill(membre.courriel);
    await autreAppareil.page.getByLabel('Mot de passe').fill(motDePasseRetabli);
    await autreAppareil.page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(autreAppareil.page).toHaveURL(/\/mon-espace$/);
    await autreAppareil.page.goto('/mon-espace/securite');
    await expect(autreAppareil.page.locator('p.adresse-courriel')).toHaveText(membre.courriel);
    await expect(autreAppareil.page.getByText(/Adresse confirmée le/)).toBeVisible();

    // 7. Le lien ne sert pas deux fois.
    await session.page.goto(lienRetablissement);
    await session.page.getByLabel('Nouveau mot de passe', { exact: true }).fill(membre.motDePasse);
    await session.page.getByLabel('Confirmez le nouveau mot de passe').fill(membre.motDePasse);
    await session.page.getByRole('button', { name: 'Rétablir mon adresse' }).click();
    await expect(session.page.getByRole('alert').filter({ hasText: 'Ce lien n’est plus valable' })).toBeVisible();
  } finally {
    await session.contexte.close();
    await autreAppareil.contexte.close();
  }
});

test('un plan d’exemple se garde dans Mon espace, puis se supprime', async ({ browser }, testInfo) => {
  testInfo.setTimeout(120_000);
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
    await membreSession.page.getByRole('checkbox', { name: /Je valide cette modification/ }).check();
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
  testInfo.setTimeout(120_000);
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

    // 1. Hors de l'équipe, la page n'existe pas. L'adresse de l'équipe ne donne aucun droit tant qu'elle n'est pas
    // confirmée : un compte créé avec cette adresse par quelqu'un d'autre n'aurait rien.
    const reponse = await membreSession.page.goto('/administration/comptes');
    expect(reponse?.status()).toBe(404);
    await expect(membreSession.page.getByLabel('Pseudo ou adresse courriel du compte')).toHaveCount(0);
    expect((await adminSession.page.goto('/administration/comptes'))?.status()).toBe(404);
    await confirmerAdresse(adminSession.page, admin);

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
      page
        .locator('article.carte-sortie', { hasText: 'Compte supprimé' })
        .filter({ hasText: 'Équipe BENEX ATHLETIC' })
        .first(),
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

test('l’équipe prépare un avis d’incident, le relit, puis l’envoie : la personne visée le reçoit dans sa langue', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const suffixe = randomBytes(3).toString('hex');
  const admin: CompteTest = {
    pseudo: `test-equipe-avis-${suffixe}`,
    courriel: `admin-avis-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const membre: CompteTest = {
    pseudo: `test-avise-${suffixe}`,
    courriel: `test-avise-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  // Texte fictif, reconnaissable à son suffixe : les séries des deux gabarits tournent en parallèle.
  const francais: Record<string, string> = {
    'Ce qui s’est passé': `Incident de test ${suffixe} : aucune donnée réelle.`,
    'Date ou période de l’incident': 'Période de test',
    'Renseignements touchés': 'Catégories de test.',
    'Conséquences possibles': 'Aucune : avis de test.',
    'Ce que BENEX ATHLETIC a fait ou va faire': 'Mesures de test.',
    'Ce que vous pouvez faire': 'Rien : avis de test.',
  };
  const anglais: Record<string, string> = {
    'What happened': `Test incident ${suffixe}: no real data.`,
    'Date or period of the incident': 'Test period',
    'Information involved': 'Test categories.',
    'Possible consequences': 'None: test notice.',
    'What BENEX ATHLETIC has done or will do': 'Test measures.',
    'What you can do': 'Nothing: test notice.',
  };
  const circonstances = francais['Ce qui s’est passé'] ?? '';

  const adminSession = await ouvrir(browser, testInfo);
  const membreSession = await ouvrir(browser, testInfo);
  try {
    await inscrire(membreSession.page, membre);
    await inscrire(adminSession.page, admin);

    // 1. Hors de l'équipe, l'outil n'existe pas ; l'adresse de l'équipe ne donne aucun droit avant d'être confirmée.
    expect((await membreSession.page.goto('/administration/avis'))?.status()).toBe(404);
    expect((await adminSession.page.goto('/administration/avis'))?.status()).toBe(404);
    await confirmerAdresse(adminSession.page, admin);
    const page = adminSession.page;
    await page.goto('/administration/avis');
    await expect(page.getByRole('heading', { name: 'Avis d’incident', level: 1 })).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Une ligne qui ne correspond à aucun compte bloque la préparation ; la saisie reste.
    const formulaire = page.getByRole('form', { name: 'Préparer un avis' });
    await formulaire.getByLabel('Seulement les comptes de la liste').check();
    await formulaire.getByLabel('Liste des comptes').fill(`${membre.courriel.toUpperCase()}\ntest-absent-${suffixe}`);
    for (const [libelle, valeur] of Object.entries({ ...francais, ...anglais })) {
      await formulaire.getByLabel(libelle, { exact: true }).fill(valeur);
    }
    await formulaire.getByRole('button', { name: 'Préparer l’avis pour relecture' }).click();
    await expect(page.getByText(`Aucun compte ne correspond à cette ligne : test-absent-${suffixe}.`)).toBeVisible();
    await expect(formulaire.getByLabel('What happened', { exact: true })).toHaveValue(anglais['What happened'] ?? '');
    await verifierAccessibilite(page);

    // 3. Liste corrigée : la page de relecture montre le compte visé et le courriel tel qu'il partira.
    await formulaire.getByLabel('Liste des comptes').fill(membre.pseudo);
    await formulaire.getByRole('button', { name: 'Préparer l’avis pour relecture' }).click();
    await expect(page).toHaveURL(/\/administration\/avis\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Relire l’avis', level: 1 })).toBeVisible();
    await expect(page.getByText(`Comptes de la liste : ${membre.pseudo}.`)).toBeVisible();
    const apercuFrancais = page.getByRole('region', { name: 'Courriel en français' });
    await expect(apercuFrancais).toContainText('Bonjour [pseudo du compte],');
    await expect(apercuFrancais).toContainText(circonstances);
    await expect(page.getByRole('region', { name: 'Courriel en anglais' })).toContainText(
      anglais['What happened'] ?? '',
    );
    await verifierAccessibilite(page);

    // 4. Sans la case du registre, ou sans ENVOYER en majuscules : rien ne part.
    const envoi = page.getByRole('form', { name: 'Envoyer l’avis' });
    const bouton = envoi.getByRole('button', { name: 'Envoyer l’avis à 1 compte' });
    await envoi.getByLabel('Écrivez ENVOYER pour confirmer').fill('ENVOYER');
    await bouton.click();
    await expect(page.getByText('Confirmez que l’incident est inscrit au registre des incidents')).toBeVisible();
    await envoi.getByLabel(/inscrit au registre des incidents/).check();
    await envoi.getByLabel('Écrivez ENVOYER pour confirmer').fill('envoyer');
    await bouton.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Écrivez ENVOYER, en majuscules' })).toBeVisible();

    // 5. Case cochée et ENVOYER : l'avis part ; il ne peut plus être modifié ni renvoyé.
    await envoi.getByLabel(/inscrit au registre des incidents/).check();
    await envoi.getByLabel('Écrivez ENVOYER pour confirmer').fill('ENVOYER');
    await bouton.click();
    await expect(page).toHaveURL(/\/administration\/avis\/[0-9a-f-]{36}\?etat=envoye$/);
    await expect(
      page.getByRole('status').filter({ hasText: 'Avis envoyé : 1 message est dans la file d’envoi.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Avis envoyé', level: 1 })).toBeVisible();
    await expect(page.getByRole('form', { name: 'Envoyer l’avis' })).toHaveCount(0);
    await verifierAccessibilite(page);

    // 6. La personne reçoit l'avis dans la langue de ses courriels, avec le texte écrit par l'équipe.
    const message = await attendreCourriel(membre.courriel, circonstances);
    expect(message.sujet).toBe('Avis d’incident de confidentialité concernant votre compte BENEX ATHLETIC');
    expect(message.texte).toContain(`Bonjour ${membre.pseudo},`);
    expect(message.texte).toContain(`Ce que vous pouvez faire\n${francais['Ce que vous pouvez faire']}`);
    expect(message.texte).not.toContain(anglais['What happened']);
    expect(message.texte).toContain('BENEX ATHLETIC ne vous demandera jamais votre mot de passe.');

    // 7. Le journal de l'équipe garde l'envoi, sans le texte ; la liste montre l'avis envoyé.
    await page.goto('/administration/journal');
    await expect(page.locator('article.carte-sortie', { hasText: 'Avis d’incident envoyé' }).first()).toBeVisible();
    expect(await page.innerText('body')).not.toContain(circonstances);
    await page.goto('/administration/avis');
    const carte = page.locator('article.carte-sortie', { hasText: circonstances });
    await expect(carte).toContainText('Comptes choisis');
    await expect(carte).toContainText('1 message');
  } finally {
    await adminSession.contexte.close();
    await membreSession.contexte.close();
  }
});

test('un profil signalé : l’équipe remplace le pseudo et retire la présentation, la personne conteste et retrouve son profil', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const suffixe = randomBytes(3).toString('hex');
  const admin: CompteTest = {
    pseudo: `test-moderation-${suffixe}`,
    courriel: `admin-profils-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const vise: CompteTest = {
    pseudo: `test-p-${suffixe}`,
    courriel: `test-p-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const signaleur: CompteTest = {
    pseudo: `test-s-${suffixe}`,
    courriel: `test-s-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const presentation = `Présentation de test ${suffixe}, à retirer.`;
  const explication = `Texte de test ${suffixe} : le pseudo et la présentation visent un autre membre.`;
  const contestation = `Texte de test ${suffixe} : ce pseudo est un surnom, il ne vise personne.`;
  const reponse = `Texte de test ${suffixe} : profil rendu après relecture.`;

  const viseSession = await ouvrir(browser, testInfo);
  const signaleurSession = await ouvrir(browser, testInfo);
  const adminSession = await ouvrir(browser, testInfo);
  try {
    // 1. La personne rend son profil visible aux membres, avec une présentation.
    await inscrire(viseSession.page, vise);
    await viseSession.page.goto('/mon-espace/profil');
    await viseSession.page.getByLabel('Présentation').fill(presentation);
    await viseSession.page.getByLabel('Rendre mon profil visible aux membres connectés').check();
    await viseSession.page.getByRole('button', { name: 'Enregistrer le profil' }).click();
    await expect(viseSession.page.getByText('Profil enregistré.')).toBeVisible();

    // 2. Un autre membre signale le profil depuis sa page.
    await inscrire(signaleurSession.page, signaleur);
    await signaleurSession.page.goto(`/communaute/membres/${vise.pseudo}`);
    await expect(signaleurSession.page.getByText(presentation)).toBeVisible();
    const signalement = signaleurSession.page.locator('section[aria-labelledby="actions-titre"] details.signalement');
    await signalement.locator('summary').click();
    const raison = signalement.getByLabel('Raison du signalement');
    const precisions = signalement.getByLabel('Précisions (obligatoires si « Autre raison »)');
    // Aucune raison choisie d'avance ; après un refus, l'erreur est sous son champ et la raison choisie reste.
    await expect(raison).toHaveValue('');
    await raison.selectOption('autre');
    await signalement.getByRole('button', { name: 'Envoyer le signalement' }).click();
    await expect(precisions).toHaveAccessibleDescription('Précisez la raison du signalement, en quelques mots.');
    await expect(raison).toHaveValue('autre');
    await expect(raison).not.toHaveAttribute('aria-invalid');
    await verifierAccessibilite(signaleurSession.page);
    await raison.selectOption('harcelement');
    await signalement.getByRole('button', { name: 'Envoyer le signalement' }).click();
    await expect(signalement.getByRole('status')).toBeVisible();

    // 3. L'équipe applique les mesures : au moins une mesure, la règle et l'explication sont exigées.
    await inscrire(adminSession.page, admin);
    await confirmerAdresse(adminSession.page, admin);
    await adminSession.page.goto('/administration/signalements');
    const carte = adminSession.page.locator('article.carte-sortie', { hasText: `Profil de ${vise.pseudo}` });
    await expect(carte.getByText(presentation)).toBeVisible();
    await carte.getByLabel('Règle enfreinte (pour une mesure)').selectOption('respect');
    await carte.getByLabel('Explication pour l’auteur (pour une mesure)').fill(explication);
    await carte.getByRole('button', { name: 'Appliquer les mesures' }).click();
    await expect(carte.getByText(/Choisissez au moins une mesure/)).toBeVisible();
    // Ce qui a été saisi avant l'erreur reste affiché, la règle choisie comprise.
    await expect(carte.getByLabel('Règle enfreinte (pour une mesure)')).toHaveValue('respect');
    await expect(carte.getByLabel('Explication pour l’auteur (pour une mesure)')).toHaveValue(explication);
    await verifierAccessibilite(adminSession.page);
    await carte.getByLabel('Remplacer le pseudo par un pseudo neutre').check();
    await carte.getByLabel('Retirer la présentation').check();
    await carte.getByRole('button', { name: 'Appliquer les mesures' }).click();
    // La carte suit le compte sous son nouveau pseudo : celle de l'ancien pseudo disparaît.
    await expect(carte).toHaveCount(0);

    // 4. La personne voit l'avis dans Mon espace et dans Mon profil ; le pseudo retiré ne se reprend pas.
    await viseSession.page.goto('/mon-espace');
    await expect(viseSession.page.getByText('Une mesure s’applique à votre profil')).toBeVisible();
    await viseSession.page.goto('/mon-espace/profil');
    const neutre = await viseSession.page.getByLabel('Pseudo public').inputValue();
    expect(neutre).toMatch(/^membre-[0-9a-f]{6}$/);
    await expect(viseSession.page.getByLabel('Présentation')).toHaveValue('');
    const avisProfil = viseSession.page
      .getByRole('note')
      .filter({ hasText: 'L’équipe BENEX ATHLETIC a remplacé votre pseudo' });
    await expect(avisProfil).toContainText('retiré votre présentation');
    await expect(avisProfil).toContainText('règles de la communauté ; le pseudo retiré ne peut pas être repris.');
    await verifierAccessibilite(viseSession.page);
    await viseSession.page.getByLabel('Pseudo public').fill(vise.pseudo);
    await viseSession.page.getByRole('button', { name: 'Enregistrer le profil' }).click();
    await expect(
      viseSession.page
        .getByRole('alert')
        .filter({ hasText: 'Ce pseudo n’est pas disponible : choisissez-en un autre.' }),
    ).toBeVisible();

    await adminSession.page.goto('/administration/signalements');
    const traitee = adminSession.page.locator('article.carte-sortie', { hasText: `Profil de ${neutre}` });
    await expect(traitee.getByText(/Mesure prise sur le profil le/)).toBeVisible();
    await expect(traitee.getByRole('button', { name: 'Appliquer les mesures' })).toHaveCount(0);

    // 5. Les membres voient le pseudo neutre, sans présentation ; l'ancien pseudo ne mène plus au profil.
    expect((await signaleurSession.page.goto(`/communaute/membres/${vise.pseudo}`))?.status()).toBe(404);
    await signaleurSession.page.goto(`/communaute/membres/${neutre}`);
    await expect(signaleurSession.page.getByRole('heading', { name: neutre })).toBeVisible();
    expect(await signaleurSession.page.innerText('body')).not.toContain(presentation);
    // La personne qui a signalé apprend qu'une mesure a été prise, sans savoir laquelle ni pourquoi.
    await signaleurSession.page.goto('/mon-espace/moderation');
    const suivis = signaleurSession.page.locator('section[aria-labelledby="signalements-titre"]');
    await expect(suivis.getByRole('cell', { name: 'Mesure prise sur le profil par l’équipe' })).toBeVisible();
    expect(await signaleurSession.page.innerText('body')).not.toContain(explication);
    await verifierAccessibilite(signaleurSession.page);

    // 6. La personne lit la décision et ce qui a été retiré, sans savoir qui a signalé, puis la conteste.
    await avisProfil.getByRole('link', { name: 'Lire la décision et la contester' }).click();
    await expect(viseSession.page).toHaveURL(/\/mon-espace\/moderation$/);
    const decision = viseSession.page.locator('section[aria-labelledby="decisions-titre"] article.carte-sortie', {
      hasText: 'Votre profil',
    });
    await expect(decision.getByText(`Pseudo « ${vise.pseudo} » remplacé par « ${neutre} ».`)).toBeVisible();
    await expect(decision.getByText(presentation)).toBeVisible();
    await expect(decision.getByText(explication)).toBeVisible();
    await expect(decision.getByText('Respect des personnes')).toBeVisible();
    expect(await viseSession.page.innerText('body')).not.toContain(signaleur.pseudo);
    await verifierAccessibilite(viseSession.page);
    await decision.getByText('Contester cette décision', { exact: true }).click();
    await decision.getByLabel('Pourquoi contestez-vous cette décision ?').fill(contestation);
    await decision.getByRole('button', { name: 'Envoyer la contestation' }).click();
    await expect(decision.getByText('Contestation en cours d’examen')).toBeVisible();

    // 7. L'équipe lit ce qui a été retiré et accepte : la décision est levée, le profil est rendu.
    await adminSession.page.goto('/administration/contestations');
    const aExaminer = adminSession.page.locator('article.carte-sortie', { hasText: contestation });
    await expect(aExaminer.getByText(`Pseudo retiré : ${vise.pseudo}, remplacé par ${neutre}`)).toBeVisible();
    await expect(aExaminer.getByText(presentation)).toBeVisible();
    await verifierAccessibilite(adminSession.page);
    await aExaminer.getByLabel('Accepter : lever la décision et rendre ce qui a été retiré du profil').check();
    await aExaminer.getByLabel('Réponse à l’auteur').fill(reponse);
    await aExaminer.getByRole('button', { name: 'Enregistrer la réponse' }).click();
    await expect(aExaminer).toHaveCount(0);

    await viseSession.page.goto('/mon-espace/profil');
    await expect(viseSession.page.getByLabel('Pseudo public')).toHaveValue(vise.pseudo);
    await expect(viseSession.page.getByLabel('Présentation')).toHaveValue(presentation);
    await expect(viseSession.page.getByRole('note').filter({ hasText: 'L’équipe BENEX ATHLETIC a' })).toHaveCount(0);
    await viseSession.page.goto('/mon-espace/moderation');
    await expect(decision.getByText('Contestation acceptée : décision levée')).toBeVisible();
    await expect(decision.getByText(reponse)).toBeVisible();
    await signaleurSession.page.goto('/mon-espace/moderation');
    await expect(
      suivis.getByRole('cell', { name: 'Mesure prise sur le profil, puis levée après réexamen' }),
    ).toBeVisible();
    expect(await signaleurSession.page.innerText('body')).not.toContain(contestation);

    // Le journal des décisions garde la mesure, sans le pseudo retiré ni la présentation.
    await adminSession.page.goto('/administration/journal');
    await expect(
      adminSession.page.locator('article.carte-sortie', { hasText: 'Mesure prise sur un profil' }).first(),
    ).toBeVisible();
    expect(await adminSession.page.innerText('body')).not.toContain(presentation);
  } finally {
    await viseSession.contexte.close();
    await signaleurSession.contexte.close();
    await adminSession.contexte.close();
  }
});

test('un membre bloqué : retour au fil avec un avis, profils et sorties fermés aux deux, puis déblocage', async ({
  browser,
}, testInfo) => {
  testInfo.setTimeout(120_000);
  const suffixe = randomBytes(3).toString('hex');
  const bloqueur: CompteTest = {
    pseudo: `test-bloqueur-${suffixe}`,
    courriel: `test-bloqueur-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const bloque: CompteTest = {
    pseudo: `test-bloque-${suffixe}`,
    courriel: `test-bloque-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const titre = `Sortie de test ${suffixe}`;
  const bloqueurSession = await ouvrir(browser, testInfo);
  const bloqueSession = await ouvrir(browser, testInfo);
  try {
    // 1. Les deux profils sont ouverts ; la personne qui sera bloquée partage une sortie.
    for (const [session, compte] of [
      [bloqueurSession, bloqueur],
      [bloqueSession, bloque],
    ] as const) {
      await inscrire(session.page, compte);
      await session.page.goto('/mon-espace/profil');
      await session.page.getByLabel('Rendre mon profil visible aux membres connectés').check();
      await session.page.getByRole('button', { name: 'Enregistrer le profil' }).click();
      await expect(session.page.getByText('Profil enregistré.')).toBeVisible();
    }
    await confirmerAdresse(bloqueSession.page, bloque);
    const sortieId = await creerSortie(bloqueSession.page, titre);
    await bloqueSession.page.getByLabel('Partagée avec les membres connectés').check();
    await bloqueSession.page.getByLabel(/Je comprends que le titre/).check();
    await bloqueSession.page.getByRole('button', { name: 'Enregistrer la visibilité' }).click();
    await expect(bloqueSession.page.getByRole('status').filter({ hasText: 'Sortie partagée' })).toBeVisible();

    // 2. Bloquée depuis son profil : la page se ferme, le fil le confirme et ne montre plus la sortie.
    await bloqueurSession.page.goto(`/communaute/membres/${bloque.pseudo}`);
    await expect(bloqueurSession.page.getByRole('link', { name: titre })).toBeVisible();
    await bloqueurSession.page.getByRole('button', { name: `Bloquer ${bloque.pseudo}` }).click();
    await expect(bloqueurSession.page).toHaveURL(/\/communaute\?avis=membre-bloque$/);
    const avis = bloqueurSession.page.getByRole('status').filter({ hasText: 'Membre bloqué' });
    await expect(avis).toHaveText(
      'Membre bloqué : vous ne voyez plus ses sorties, ses commentaires ni son profil, et réciproquement. Vous pouvez le débloquer dans Mon profil.',
    );
    await expect(bloqueurSession.page.getByRole('link', { name: titre })).toHaveCount(0);
    await verifierAccessibilite(bloqueurSession.page);

    // 3. Chaque page de l'autre est fermée, dans les deux sens.
    for (const [session, adresse] of [
      [bloqueurSession, `/communaute/membres/${bloque.pseudo}`],
      [bloqueurSession, `/communaute/sorties/${sortieId}`],
      [bloqueSession, `/communaute/membres/${bloqueur.pseudo}`],
    ] as const) {
      expect((await session.page.goto(adresse))?.status(), adresse).toBe(404);
    }

    // 4. Débloquée depuis Mon profil, elle est de nouveau visible ; bloquer depuis la sortie ramène aussi au fil.
    await bloqueurSession.page.goto('/mon-espace/profil');
    const bloques = bloqueurSession.page.getByRole('region', { name: 'Membres bloqués' });
    await expect(bloques.getByText(bloque.pseudo, { exact: true })).toBeVisible();
    await bloques.getByRole('button', { name: 'Débloquer' }).click();
    await expect(bloques.getByText('Aucun membre bloqué.')).toBeVisible();
    await bloqueurSession.page.goto(`/communaute/sorties/${sortieId}`);
    await expect(bloqueurSession.page.getByRole('heading', { level: 1 })).toHaveText(titre);
    await bloqueurSession.page.getByRole('button', { name: `Bloquer ${bloque.pseudo}` }).click();
    await expect(bloqueurSession.page).toHaveURL(/\/communaute\?avis=membre-bloque$/);
    await expect(avis).toBeVisible();
  } finally {
    await bloqueurSession.contexte.close();
    await bloqueSession.contexte.close();
  }
});
