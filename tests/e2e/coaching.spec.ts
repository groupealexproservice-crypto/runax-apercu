import { randomBytes, randomInt } from 'node:crypto';
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
  type Request,
  type TestInfo,
} from '@playwright/test';
import { dateDuJour } from '../../lib/domain/validation';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { attendreCourriel, lienDe } from './courriels';

/**
 * Parcours du rôle coach sans paiement : l'équipe accorde le rôle et propose l'affectation, l'athlète accepte,
 * le coach rédige puis publie, et seule son athlète voit le programme publié. Les comptes sont des comptes de test :
 * courriels sur le domaine réservé .test, pseudos préfixés par « test- ». Les mots de passe sont générés à chaque série.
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

/** Adresse distincte par navigateur de test : les limites de tentatives ne se mélangent pas entre comptes. */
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

/** Ouvre le bloc « Modifier ce programme », remplace le contenu et enregistre. La page ne montre qu'un programme. */
async function modifierContenu(page: Page, contenu: string): Promise<void> {
  const bloc = page.locator('details').filter({ hasText: 'Modifier ce programme' });
  if (!(await bloc.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await bloc.locator('summary').click();
  }
  await bloc.getByLabel('Contenu').fill(contenu);
  await bloc.getByRole('button', { name: 'Enregistrer les modifications' }).click();
}

/** Écrit dans le fil ouvert : la réponse le dit, et le champ se vide. */
async function envoyerMessage(page: Page, texte: string): Promise<void> {
  await page.getByLabel('Message', { exact: true }).fill(texte);
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Message envoyé.' })).toBeVisible();
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('');
}

/** Écrit une sortie d'aujourd'hui, de trente minutes, dans le journal de cette personne. */
async function noterUneSortie(page: Page, titre: string, km: string, notes = ''): Promise<void> {
  await page.goto('/mon-espace/sorties/nouvelle');
  await page.getByLabel('Date').fill(dateDuJour(new Date()));
  await page.getByLabel('Titre').fill(titre);
  await page.getByLabel('Distance (km)').fill(km);
  await page.getByLabel('Durée', { exact: true }).fill('30:00');
  await page.getByLabel('Notes (facultatif)').fill(notes);
  await page.getByRole('button', { name: 'Enregistrer la sortie' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
}

/** Rejoue exactement l'action d'alerte capturée, avec la session du coach, sans endpoint inventé. */
async function rejouerDecision(page: Page, originale: Request): Promise<void> {
  const entetes = originale.headers();
  const corps = originale.postDataBuffer();
  expect(entetes['next-action']).toBeTruthy();
  expect(corps).not.toBeNull();
  const headers: Record<string, string> = { origin: new URL(originale.url()).origin };
  for (const nom of ['next-action', 'next-router-state-tree', 'content-type', 'accept']) {
    if (entetes[nom] !== undefined) headers[nom] = entetes[nom];
  }
  const resultat = await page.request.post(originale.url(), { headers, data: corps! });
  expect(resultat.status()).toBeLessThan(500);
}

/** Ligne « auteur · date » d'un message du fil, retrouvé par son texte. */
function messageAffiche(page: Page, texte: string) {
  return page.getByRole('article').filter({ hasText: texte }).locator('.carte-sortie__meta');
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

/** Les droits de l'équipe exigent une adresse confirmée : on ouvre le lien reçu à l'inscription (capteur SMTP local). */
async function confirmerAdresse(page: Page, compte: CompteTest): Promise<void> {
  const message = await attendreCourriel(compte.courriel, '/compte/verifier#jeton=');
  await page.goto(lienDe(message, '/compte/verifier'));
  await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
}

test('le coach rattaché par l’équipe publie un programme que seule son athlète voit', async ({ browser }, testInfo) => {
  testInfo.setTimeout(180_000);
  const suffixe = randomBytes(3).toString('hex');
  // Un compte administrateur par gabarit, par essai et par série, déclaré dans playwright.config.ts.
  const admin: CompteTest = {
    pseudo: `test-admin-${suffixe}`,
    courriel: `admin-coaching-${testInfo.project.name}-r${testInfo.retry}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const coach: CompteTest = {
    pseudo: `test-coach-${suffixe}`,
    courriel: `test-coach-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const athlete: CompteTest = {
    pseudo: `test-athlete-${suffixe}`,
    courriel: `test-athlete-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const tiers: CompteTest = {
    pseudo: `test-tiers-${suffixe}`,
    courriel: `test-tiers-${suffixe}@example.test`,
    motDePasse: nouveauMotDePasse(),
  };
  const titre = `Programme de test ${suffixe}`;
  const contenu = `Texte de test ${suffixe}, sans valeur réelle : trois sorties faciles.`;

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

    // 1. Les pages de l'équipe n'existent pas pour un membre ordinaire.
    expect((await tiersSession.page.goto('/administration/coachs'))?.status()).toBe(404);
    expect((await athleteSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);

    // 2. L'équipe accorde le rôle coach, puis propose l'affectation à l'athlète.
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
    await verifierAccessibilite(adminSession.page);

    // 3. L'athlète voit la proposition et l'accepte. Avant cela, rien n'est partagé avec le coach.
    await athleteSession.page.goto('/mon-espace/coaching');
    await expect(athleteSession.page.getByRole('heading', { name: `Coach proposé : ${coach.pseudo}` })).toBeVisible();
    // Ce que le coach verra est dit avant l'acceptation, alertes de santé comprises.
    await expect(athleteSession.page.getByRole('heading', { name: 'Ce que votre coach verra' })).toBeVisible();
    await expect(athleteSession.page.getByText('il lit l’alerte, pas votre texte')).toBeVisible();
    await verifierAccessibilite(athleteSession.page);
    // Accepter sans cocher l'avertissement de responsabilité est refusé ; une fois coché, le suivi commence.
    await athleteSession.page.getByRole('button', { name: 'Accepter' }).click();
    await expect(athleteSession.page.getByText('Lisez l’avertissement de responsabilité').first()).toBeVisible();
    await athleteSession.page.getByLabel('J’ai lu cet avertissement et je l’accepte.').check();
    await athleteSession.page.getByRole('button', { name: 'Accepter' }).click();
    await expect(athleteSession.page.getByRole('status').filter({ hasText: 'Coaching accepté' })).toBeVisible();
    await verifierAccessibilite(athleteSession.page);

    // 4. Le coach ouvre le suivi et rédige un brouillon : l'athlète ne le voit pas encore.
    await coachSession.page.goto('/mon-espace/coach');
    await coachSession.page.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await coachSession.page.getByLabel('Titre du programme').fill(titre);
    await coachSession.page.getByLabel('Contenu').fill(contenu);
    await coachSession.page.getByRole('button', { name: 'Créer le brouillon' }).click();
    await expect(
      coachSession.page.getByRole('status').filter({ hasText: 'Programme enregistré en brouillon' }),
    ).toBeVisible();
    await verifierAccessibilite(coachSession.page);

    await athleteSession.page.goto('/mon-espace/coaching');
    await expect(athleteSession.page.getByRole('heading', { name: titre })).toHaveCount(0);

    // 5. Le coach publie : l'athlète voit le programme, avec le pseudo de son coach.
    await coachSession.page.getByRole('button', { name: 'Publier' }).click();
    await expect(coachSession.page.getByRole('status').filter({ hasText: 'Programme publié' })).toBeVisible();

    await athleteSession.page.goto('/mon-espace/coaching');
    await expect(athleteSession.page.getByRole('heading', { name: titre })).toBeVisible();
    await expect(athleteSession.page.getByText(contenu)).toBeVisible();
    await expect(athleteSession.page.getByText(`Par ${coach.pseudo}`)).toBeVisible();
    await verifierAccessibilite(athleteSession.page);

    // 5 bis. Deux onglets du coach sur le même programme (verrou optimiste) : le premier enregistre ; le second, ouvert
    // avant, est refusé au lieu d'écraser cette version, et sa saisie reste affichée. Le premier onglet, à jour,
    // enregistre de nouveau.
    const versionPremierOnglet = `${contenu} Version du premier onglet.`;
    const versionSecondOnglet = `${contenu} Version du second onglet.`;
    const versionFinale = `${contenu} Seconde modification du premier onglet.`;
    const secondOnglet = await coachSession.contexte.newPage();
    try {
      await secondOnglet.goto(coachSession.page.url());
      await modifierContenu(coachSession.page, versionPremierOnglet);
      await expect(coachSession.page.getByRole('status').filter({ hasText: 'Programme modifié' })).toBeVisible();

      await modifierContenu(secondOnglet, versionSecondOnglet);
      await expect(secondOnglet.getByRole('alert').filter({ hasText: 'modifié entre-temps' })).toBeVisible();
      await expect(secondOnglet.locator('details').getByLabel('Contenu')).toHaveValue(versionSecondOnglet);
      await verifierAccessibilite(secondOnglet);

      await modifierContenu(coachSession.page, versionFinale);
      await expect(coachSession.page.locator('.texte-libre').filter({ hasText: versionFinale })).toBeVisible();
      await expect(coachSession.page.getByRole('alert').filter({ hasText: 'modifié entre-temps' })).toHaveCount(0);
    } finally {
      await secondOnglet.close();
    }

    // Le programme est publié : l'athlète voit la dernière version enregistrée, jamais celle du second onglet.
    await athleteSession.page.goto('/mon-espace/coaching');
    await expect(athleteSession.page.getByText(versionFinale)).toBeVisible();
    await expect(athleteSession.page.getByText(versionSecondOnglet)).toHaveCount(0);

    // 5 ter. L'athlète et le coach s'écrivent ; une personne tierce n'ouvre pas leur fil.
    const [question, reponse, relais] = ['Question', 'Réponse', 'Relais'].map((mot) => `${mot} de test ${suffixe}`) as [
      string,
      string,
      string,
    ];
    await athleteSession.page.goto('/mon-espace/messages');
    await athleteSession.page.getByRole('link', { name: coach.pseudo, exact: true }).click();
    await expect(athleteSession.page.getByRole('heading', { level: 1 })).toHaveText(`Fil avec ${coach.pseudo}`);
    await expect(athleteSession.page.getByText('Aucun message pour l’instant.')).toBeVisible();
    await envoyerMessage(athleteSession.page, question);
    await expect(messageAffiche(athleteSession.page, question)).toHaveText(/^Vous · /);
    await verifierAccessibilite(athleteSession.page);
    const fil = new URL(athleteSession.page.url()).pathname;
    expect((await tiersSession.page.goto(fil))?.status()).toBe(404);

    await coachSession.page.goto('/mon-espace/messages');
    await coachSession.page.getByRole('link', { name: athlete.pseudo, exact: true }).click();
    await expect(messageAffiche(coachSession.page, question)).toHaveText(/^Athlète · /);
    await envoyerMessage(coachSession.page, reponse);

    // L'équipe voit les deux pseudos, sans le texte ; elle ouvre le fil, écrit, et son message s'affiche au nom de
    // l'équipe. L'ouverture et l'envoi sont au journal des décisions.
    await adminSession.page.goto('/administration/messages');
    await expect(adminSession.page.getByText(reponse)).toHaveCount(0);
    await verifierAccessibilite(adminSession.page);
    await adminSession.page
      .getByRole('link', { name: `Fil de ${athlete.pseudo} avec ${coach.pseudo}`, exact: true })
      .first()
      .click();
    await expect(
      adminSession.page.getByRole('heading', { name: `Fil ouvert : ${athlete.pseudo} avec ${coach.pseudo}` }),
    ).toBeVisible();
    await expect(messageAffiche(adminSession.page, reponse)).toHaveText(/^Coach · /);
    await envoyerMessage(adminSession.page, relais);
    await verifierAccessibilite(adminSession.page);
    for (const page of [athleteSession.page, coachSession.page]) {
      await page.reload();
      await expect(messageAffiche(page, relais)).toHaveText(/^Équipe RUNAX · /);
      await expect(page.getByText(admin.pseudo)).toHaveCount(0);
    }
    await adminSession.page.goto('/administration/journal');
    for (const geste of ['Fil athlète et coach lu par l’équipe', 'Message de l’équipe dans un fil athlète et coach']) {
      await expect(adminSession.page.getByRole('heading', { level: 2, name: geste }).first()).toBeVisible();
    }

    // SEC-P0-A : une alerte de santé et son message automatique disparaissent au retrait, même après rejeu serveur.
    const pageAthlete = athleteSession.page;
    const pageCoach = coachSession.page;
    const cheminFilCoach = new URL(pageCoach.url()).pathname;
    const signal = 'Le ressenti ou les notes citent une douleur, une blessure, une tendinite ou un épuisement.';
    const autoSante = `${signal} Le coach confirme l’alerte. Le programme n’est pas modifié.`;
    await pageAthlete.goto('/mon-espace');
    await pageAthlete.getByLabel(/J’accepte que RUNAX garde mes bilans de récupération/).check();
    await pageAthlete.getByRole('button', { name: 'Accepter les bilans de récupération' }).click();
    await expect(pageAthlete.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    const noterUneDouleur = (titreSortie: string, km: string) =>
      noterUneSortie(pageAthlete, titreSortie, km, 'Douleur synthétique de test.');
    await noterUneDouleur('Course fictive SEC-P0-A', '5,5');
    await pageAthlete.goto('/mon-espace/pilotage');
    // Le poste affiche deux lectures : tout le journal, pour la personne seule, et le suivi, avec le statut du coach.
    const alertesPersonne = pageAthlete.getByRole('listitem').filter({ hasText: signal });
    const alerteAthlete = alertesPersonne.filter({ hasText: 'En attente de votre coach.' });
    await expect(alertesPersonne).toHaveCount(2);
    await verifierAccessibilite(pageAthlete);
    await expect(alerteAthlete).toBeVisible();
    await pageCoach.goto('/mon-espace/coach');
    await pageCoach.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    // La navigation se fait sans rechargement : sans cette attente, l'adresse lue serait encore celle de la liste.
    await expect(pageCoach).toHaveURL(/\/mon-espace\/coach\/athletes\/[^/]+$/);
    const cheminSuivi = new URL(pageCoach.url()).pathname;
    const alerteSante = pageCoach.locator('li.callout--warn').filter({ hasText: signal });
    await expect(alerteSante).toBeVisible();
    // Au premier jour du suivi, les deux signaux de durée sont annoncés comme illisibles, pas comme absents.
    await expect(pageCoach.getByText(/La hausse de charge se lit à partir du/)).toBeVisible();
    const demandeDecision = pageCoach.waitForRequest(
      (r) => r.method() === 'POST' && Boolean(r.headers()['next-action']),
    );
    await alerteSante.getByRole('button', { name: 'Valider', exact: true }).click();
    const actionDecision = await demandeDecision;
    await expect(pageCoach).toHaveURL(/avis=alerte-validee/);
    await pageCoach.goto(cheminFilCoach);
    await expect(pageCoach.getByText(autoSante, { exact: true })).toBeVisible();

    await pageAthlete.goto('/mon-espace/confidentialite');
    await pageAthlete.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect(pageAthlete.getByRole('status').filter({ hasText: 'Accord retiré. Vos bilans' })).toBeVisible();
    const verifierSansAutoSante = async () => {
      await pageCoach.goto(cheminFilCoach);
      await expect(pageCoach.getByText(autoSante, { exact: true })).toHaveCount(0);
      await expect(messageAffiche(pageCoach, reponse)).toBeVisible();
      const exportCoach = await pageCoach.request.get('/mon-espace/export');
      expect(exportCoach.status()).toBe(200);
      expect(exportCoach.headers()['cache-control']).toContain('no-store');
      expect(JSON.stringify(await exportCoach.json())).not.toContain(autoSante);
    };
    await pageCoach.goto('/mon-espace/coach');
    await expect(pageCoach.getByText(signal, { exact: true })).toHaveCount(0);
    await pageCoach.goto(cheminSuivi);
    await expect(pageCoach.getByText(signal, { exact: true })).toHaveCount(0);
    await rejouerDecision(pageCoach, actionDecision);
    await verifierSansAutoSante();

    await pageAthlete.goto('/mon-espace');
    await pageAthlete.getByLabel(/J’accepte que RUNAX garde mes bilans de récupération/).check();
    await pageAthlete.getByRole('button', { name: 'Accepter les bilans de récupération' }).click();
    await expect(pageAthlete.getByRole('status').filter({ hasText: 'Accord enregistré.' })).toBeVisible();
    await rejouerDecision(pageCoach, actionDecision);
    await verifierSansAutoSante();

    // Nouvelle période d'accord : la note d'avant n'ouvre aucune alerte, ni chez l'athlète ni chez le coach (CLAUDE-P0-04).
    await pageAthlete.goto('/mon-espace/pilotage');
    await expect(pageAthlete.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(alertesPersonne).toHaveCount(0);
    await pageCoach.goto(cheminSuivi);
    await expect(alerteSante).toHaveCount(0);
    // Une nouvelle note en ouvre une : le coach la confirme et lit de nouveau le message.
    await noterUneDouleur('Seconde course fictive SEC-P0-A', '6,5');
    await pageAthlete.goto('/mon-espace/pilotage');
    await expect(alerteAthlete).toBeVisible();
    await pageCoach.goto(cheminSuivi);
    await alerteSante.getByRole('button', { name: 'Valider', exact: true }).click();
    await expect(pageCoach).toHaveURL(/avis=alerte-validee/);
    await pageCoach.goto(cheminFilCoach);
    await expect(pageCoach.getByText(autoSante, { exact: true })).toBeVisible();

    // 6. Une personne sans suivi ne voit ni l'espace coach ni le programme.
    expect((await tiersSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);
    await tiersSession.page.goto('/mon-espace/coaching');
    await expect(tiersSession.page.getByText('Aucun coach rattaché pour l’instant.')).toBeVisible();
    await expect(tiersSession.page.getByRole('heading', { name: titre })).toHaveCount(0);

    // 7. L'équipe retire le rôle : le programme publié est archivé, l'athlète ne le voit plus.
    await adminSession.page.goto('/administration/coachs');
    await adminSession.page
      .getByRole('listitem')
      .filter({ has: adminSession.page.getByRole('heading', { name: coach.pseudo, exact: true }) })
      .getByRole('button', { name: 'Retirer le rôle coach' })
      .click();
    await expect(adminSession.page.getByRole('status').filter({ hasText: 'Rôle coach retiré' })).toBeVisible();
    await verifierAccessibilite(adminSession.page);

    await athleteSession.page.goto('/mon-espace/coaching');
    await expect(athleteSession.page.getByRole('heading', { name: titre })).toHaveCount(0);
    expect((await coachSession.page.goto('/mon-espace/coach'))?.status()).toBe(404);

    // Le suivi est terminé : le fil se lit encore, sans plus rien recevoir.
    await athleteSession.page.goto(fil);
    await expect(messageAffiche(athleteSession.page, reponse)).toBeVisible();
    await expect(athleteSession.page.getByText(/^Ce fil est en lecture/)).toBeVisible();
    await expect(athleteSession.page.getByLabel('Message', { exact: true })).toHaveCount(0);
    await verifierAccessibilite(athleteSession.page);

    // 8. L'ancien coach ne lit plus le message de santé, dans le fil ni dans son export ; l'athlète garde le sien.
    await verifierSansAutoSante();
    await expect(pageAthlete.getByText(autoSante, { exact: true })).toBeVisible();
    expect(JSON.stringify(await (await pageAthlete.request.get('/mon-espace/export')).json())).toContain(autoSante);

    // 9. Nouveau suivi du même couple : ni l'ancien message de santé ni l'ancien programme ne reviennent.
    await adminSession.page.goto('/administration/coachs');
    await adminSession.page.getByLabel('Pseudo du compte').fill(coach.pseudo);
    await adminSession.page.getByRole('button', { name: 'Accorder le rôle coach' }).click();
    await expect(adminSession.page.getByRole('status').filter({ hasText: 'Rôle coach accordé' })).toBeVisible();
    await adminSession.page.getByLabel('Pseudo du coach').fill(coach.pseudo);
    await adminSession.page.getByLabel('Pseudo de l’athlète').fill(athlete.pseudo);
    await adminSession.page.getByRole('button', { name: 'Proposer l’affectation' }).click();
    await expect(adminSession.page.getByRole('status').filter({ hasText: 'Proposition envoyée' })).toBeVisible();
    await pageAthlete.goto('/mon-espace/coaching');
    await pageAthlete.getByLabel('J’ai lu cet avertissement et je l’accepte.').check();
    await pageAthlete.getByRole('button', { name: 'Accepter' }).click();
    await expect(pageAthlete.getByRole('status').filter({ hasText: 'Coaching accepté' })).toBeVisible();
    await verifierSansAutoSante();

    // Rien d'avant ce suivi ne passe sans un choix de l'athlète, catégorie par catégorie, et ce choix se retire.
    const partages = pageAthlete.getByRole('group', { name: 'Ce que mon coach voit d’avant ce suivi' });
    await expect(partages.getByRole('checkbox')).toHaveCount(5);
    await expect(partages.getByRole('checkbox', { checked: true })).toHaveCount(0);
    const sortiesLues = async () => {
      await pageCoach.goto('/mon-espace/coach');
      return pageCoach.getByText('Seconde course fictive SEC-P0-A').count();
    };
    expect(await sortiesLues()).toBe(0);
    const anciennes = partages.getByRole('checkbox', { name: /^Mes sorties plus anciennes/ });
    await anciennes.check();
    await pageAthlete.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    await expect(pageAthlete.getByRole('status').filter({ hasText: 'Vos choix sont enregistrés' })).toBeVisible();
    await expect(anciennes).toBeChecked();
    await expect(partages.getByRole('checkbox', { checked: true })).toHaveCount(1);
    await verifierAccessibilite(pageAthlete);
    expect(await sortiesLues()).toBeGreaterThan(0);
    await pageCoach.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await expect(pageCoach.getByText(/d’avant ce suivi\s: ses sorties\./)).toBeVisible();
    await anciennes.uncheck();
    await pageAthlete.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    // La case est vide avant même l'envoi : attendre l'effet chez le coach, sinon le rechargement annule la demande.
    await expect.poll(sortiesLues).toBe(0);
    await expect(partages.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await pageAthlete.reload();
    await expect(partages.getByRole('checkbox', { checked: true })).toHaveCount(0);
    expect(await sortiesLues()).toBe(0);

    await pageCoach.getByRole('link', { name: 'Ouvrir le suivi' }).click();
    await expect(pageCoach.getByText(/L’athlète n’a rien partagé d’avant/)).toBeVisible();
    await expect(pageCoach.getByText(/^1\sprogramme d’un suivi précédent reste dans votre export/)).toBeVisible();
    await expect(pageCoach.getByRole('heading', { name: titre })).toHaveCount(0);
    await expect(pageCoach.getByRole('button', { name: 'Publier' })).toHaveCount(0);
    await verifierAccessibilite(pageCoach);

    // 10. Une deuxième personne suivie : la vue d'ensemble donne à chacune ses propres totaux, et rien d'avant son suivi.
    const pageTiers = tiersSession.page;
    const ensemble = pageCoach.getByRole('region', { name: 'Vue d’ensemble' });
    await pageCoach.goto('/mon-espace/coach');
    await expect(pageCoach.getByRole('heading', { name: 'Mes athlètes' })).toBeVisible();
    await expect(ensemble).toHaveCount(0);
    await adminSession.page.goto('/administration/coachs');
    await adminSession.page.getByLabel('Pseudo du coach').fill(coach.pseudo);
    await adminSession.page.getByLabel('Pseudo de l’athlète').fill(tiers.pseudo);
    await adminSession.page.getByRole('button', { name: 'Proposer l’affectation' }).click();
    await expect(adminSession.page.getByRole('status').filter({ hasText: 'Proposition envoyée' })).toBeVisible();
    await pageTiers.goto('/mon-espace/coaching');
    await pageTiers.getByLabel('J’ai lu cet avertissement et je l’accepte.').check();
    await pageTiers.getByRole('button', { name: 'Accepter' }).click();
    await expect(pageTiers.getByRole('status').filter({ hasText: 'Coaching accepté' })).toBeVisible();
    await noterUneSortie(pageTiers, 'Course fictive de la vue d’ensemble', '7,5');
    await pageCoach.goto('/mon-espace/coach');
    const ligneDe = (compte: CompteTest) =>
      ensemble.getByRole('row').filter({ has: pageCoach.getByRole('link', { name: compte.pseudo, exact: true }) });
    await expect(ensemble.getByRole('row')).toHaveCount(3);
    await expect(ligneDe(tiers)).toContainText(/7,5\skm/);
    await expect(ligneDe(tiers)).toContainText('1 activité');
    await expect(ligneDe(athlete)).toContainText(/0\skm/);
    await expect(ligneDe(athlete)).toContainText('Avant votre suivi');
    // Le titre d'une sortie n'y paraît pas : ce sont des totaux.
    await expect(ensemble).not.toContainText('Course fictive de la vue d’ensemble');
    await verifierAccessibilite(pageCoach);
    await ligneDe(tiers).getByRole('link').click();
    await expect(pageCoach.getByRole('heading', { level: 1 })).toContainText(tiers.pseudo);
  } finally {
    for (const session of [adminSession, coachSession, athleteSession, tiersSession]) {
      // Après un délai dépassé, la fermeture échoue aussi et cacherait la vraie erreur.
      await session.contexte.close().catch(() => undefined);
    }
  }
});
