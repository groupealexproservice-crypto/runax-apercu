import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test as testDeBase, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { getT } from '../../lib/i18n/messages';
import { terminerMonCoaching } from '../../lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '../../lib/serveur/consentements';
import type { Stockage } from '../../lib/serveur/depots/types';
import { NOM_COOKIE } from '../../lib/serveur/sessions';
import { jeuHttp, type Lecteur } from '../partages/sec-p0a-lecteurs';
import { refuserTemoins } from './controles';
import { FICHIER_GPX, gpxFictif } from './fichiers';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

/** Observe le POST normal avant que Chromium ne libère son corps à la navigation. */
async function soumettre(page: Page, formulaire: Locator, navigation = false): Promise<string> {
  const { origin, pathname } = new URL(page.url());
  const adresse = (url: URL) => url.origin === origin && url.pathname === pathname;
  const reponses: { statut: number; type: string; redirection: string; corps: string }[] = [];
  await page.route(adresse, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const reponse = await route.fetch({ maxRedirects: 0 });
    const corps = await reponse.text();
    const entetes = reponse.headers();
    await route.fulfill({ response: reponse });
    reponses.push({
      statut: reponse.status(),
      type: entetes['content-type'] ?? '',
      redirection: entetes['x-action-redirect'] ?? '',
      corps,
    });
  });
  try {
    await formulaire.locator('button[type="submit"]').click();
    await expect.poll(() => reponses.length).toBe(1);
    const { statut, type, redirection, corps } = reponses[0]!;
    expect(navigation ? [200, 303] : [200]).toContain(statut);
    // Next peut signaler la navigation même si le flux de destination est vide sur cette réponse.
    if (navigation) expect(redirection).toMatch(/^\/(?:en\/)?mon-espace\//);
    else expect(type).toContain('text/x-component');
    return corps;
  } finally {
    await page.unroute(adresse);
  }
}

function verifierTexte(corps: string, attendu: string, interdit: string): void {
  // Une assertion en échec ne doit pas imprimer le corps entier dans les journaux.
  expect(corps.includes(attendu), 'Confirmation ou refus localisé').toBe(true);
  expect(corps.includes(interdit), 'Présence de la donnée témoin du compte tiers').toBe(false);
}

async function verifierBoucleAthlete({
  page,
  autre,
  visiteur,
  langue,
  stockage,
  usagerId,
  adresseAutre,
}: {
  page: Page;
  autre: Page;
  visiteur: Page;
  langue: 'fr' | 'en';
  stockage: Stockage;
  usagerId: string;
  adresseAutre: string;
}): Promise<void> {
  const fr = langue === 'fr';
  const prefixe = fr ? '' : '/en';
  const t = getT(langue);
  const marque = randomUUID();

  await page.goto(prefixe + '/mon-espace/onboarding');
  await refuserTemoins(page, fr ? 'Tout refuser' : 'Reject all');
  const profil = page.locator('form').filter({ has: page.locator('[name="volumeHebdoMin"]') });
  const objectifProfil = 'Profil synthétique ' + marque;
  await profil.locator('[name="objectif"]').fill(objectifProfil);
  await profil.locator('[name="volumeHebdoMin"]').fill('99999');
  verifierTexte(await soumettre(page, profil), t('forms.fixFields'), adresseAutre);
  expect(await stockage.lire((depots) => depots.profils.de(usagerId))).toBeNull();
  await profil.locator('[name="volumeHebdoMin"]').fill('150');
  verifierTexte(await soumettre(page, profil), t('runnerProfile.saved'), adresseAutre);
  expect(await stockage.lire((depots) => depots.profils.de(usagerId))).toMatchObject({ objectif: objectifProfil });

  await page.goto(prefixe + '/mon-espace/plans');
  await page.getByRole('link', { name: fr ? 'Créer un plan d’exemple' : 'Create a sample plan' }).click();
  await page.getByRole('button', { name: fr ? 'Continuer' : 'Continue', exact: true }).click();
  await page.getByRole('button', { name: fr ? "Générer le plan d'exemple" : 'Generate the sample plan' }).click();
  const enregistrerPlan = page.getByRole('button', { name: fr ? 'Enregistrer dans Mon espace' : 'Save to My space' });
  const plan = page.locator('form').filter({ has: enregistrerPlan });
  verifierTexte(await soumettre(page, plan), t('plan.save.saved'), adresseAutre);
  const plans = await stockage.lire((depots) => depots.plans.de(usagerId));
  expect(plans).toHaveLength(1);
  expect((await autre.request.get(prefixe + '/mon-espace/plans/' + plans[0]!.id)).status()).toBe(404);

  await page.goto(prefixe + '/mon-espace/objectifs/nouveau');
  const objectif = page.locator('form').filter({ has: page.locator('[name="nature"]') });
  const titre = 'Objectif synthétique ' + marque;
  await objectif.locator('[name="titre"]').fill(titre);
  await objectif.locator('[name="distance"]').selectOption('10000');
  await objectif.locator('[name="date"]').fill('');
  verifierTexte(await soumettre(page, objectif), t('forms.fixFields'), adresseAutre);
  expect(await stockage.lire((depots) => depots.objectifsCourse.liste({ usagerId }))).toEqual([]);
  await objectif.locator('[name="date"]').fill(ajouterJoursIso(dateDuJour(new Date()), 30));
  await objectif.locator('[name="fuseau"]').selectOption('America/Montreal');
  expect((await soumettre(page, objectif, true)).includes(adresseAutre)).toBe(false);
  const objectifs = await stockage.lire((depots) => depots.objectifsCourse.liste({ usagerId }));
  expect(objectifs).toHaveLength(1);
  expect(objectifs[0]).toMatchObject({ titre, distanceM: 10_000, fuseau: 'America/Montreal' });
  const cheminObjectif = prefixe + '/mon-espace/objectifs/' + objectifs[0]!.id;
  await expect(page).toHaveURL(new URL(cheminObjectif, page.url()).href);
  expect((await autre.request.get(cheminObjectif)).status()).toBe(404);
  await visiteur.goto(cheminObjectif);
  await expect(visiteur).toHaveURL(/\/compte\/connexion(?:\?|$)/);

  const importer = async () => {
    await page.goto(prefixe + '/outils/import');
    await page.getByLabel(fr ? 'Ne pas utiliser les positions' : 'Do not use the positions', { exact: true }).check();
    await page.locator('input[type="file"]').setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif(11) });
    const bouton = page.getByRole('button', { name: fr ? 'Enregistrer dans mon journal' : 'Save to my log' });
    return page.locator('form').filter({ has: bouton });
  };
  const importation = await importer();
  await importation.locator('[name="distance"]').fill('');
  verifierTexte(await soumettre(page, importation), t('forms.fixFields'), adresseAutre);
  expect(await stockage.lire((depots) => depots.sorties.deAuteur(usagerId))).toEqual([]);
  await importation.locator('[name="distance"]').fill(fr ? '1,1' : '1.1');
  expect((await soumettre(page, importation, true)).includes(adresseAutre)).toBe(false);
  const sorties = await stockage.lire((depots) => depots.sorties.deAuteur(usagerId));
  expect(sorties).toHaveLength(1);
  expect(sorties[0]).toMatchObject({ distanceM: 1100, fcMoyenne: null, traceGps: null });
  await expect(page).toHaveURL(/\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
  expect((await autre.request.get(prefixe + '/mon-espace/sorties/' + sorties[0]!.id)).status()).toBe(404);
  const nouvelImport = await importer();
  await nouvelImport.locator('[name="distance"]').fill(fr ? '1,1' : '1.1');
  verifierTexte(await soumettre(page, nouvelImport), t('run.import.duplicate'), adresseAutre);
  expect(await stockage.lire((depots) => depots.sorties.deAuteur(usagerId))).toEqual(sorties);
}

type Banc = {
  jeu: ReturnType<typeof jeuHttp>;
  stockage: Stockage;
  ouvrir(lecteur: Lecteur): Promise<Page>;
};

const test = testDeBase.extend<{ banc: Banc }>({
  banc: async ({ browser }, utiliser, info) => {
    const jeu = jeuHttp(new Date());
    const dossier = await mkdtemp(join(tmpdir(), 'runax-qa-reponses-'));
    const contextes: BrowserContext[] = [];
    let base: Awaited<ReturnType<typeof basePourHttp>> | undefined;
    let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
    try {
      base = await basePourHttp(dossier, jeu.donnees);
      serveur = await demarrer(dossier, base.env);
      const baseURL = serveur.baseURL;
      const ouvrir = async (lecteur: Lecteur) => {
        // Écarte le service worker seulement pour observer directement le transport des actions.
        const contexte = await browser.newContext({ ...info.project.use, baseURL, serviceWorkers: 'block' });
        contextes.push(contexte);
        if (lecteur.jeton) {
          await contexte.addCookies([{ name: NOM_COOKIE, value: lecteur.jeton, url: baseURL, httpOnly: true }]);
        }
        return contexte.newPage();
      };
      await utiliser({ jeu, stockage: base.stockage, ouvrir });
    } finally {
      try {
        await Promise.all(contextes.map((contexte) => contexte.close()));
      } finally {
        try {
          await serveur?.fermer();
        } finally {
          try {
            await base?.fermer();
          } finally {
            await rm(dossier, { recursive: true, force: true });
          }
        }
      }
    }
  },
});

function parRole(jeu: Banc['jeu'], nom: string): Lecteur {
  return jeu.lecteurs.find((lecteur) => lecteur.role === nom)!;
}

test('réponses privées après fin du suivi et après retrait de l’accord de récupération', async ({ banc }, info) => {
  test.setTimeout(90_000);
  const { jeu, ouvrir, stockage } = banc;
  const langue = info.project.name === 'mobile' ? 'en' : 'fr';
  const prefixe = langue === 'en' ? '/en' : '';
  const t = getT(langue);
  const athlete = parRole(jeu, 'athlète suivi');
  const coach = parRole(jeu, 'coach du suivi actif');
  const ancien = parRole(jeu, 'ancien coach');
  const tiers = parRole(jeu, 'membre sans lien');
  const visiteur = parRole(jeu, 'visiteur');
  const suivi = jeu.donnees.affectations!.find(
    (lien) => lien.athleteId === athlete.id && lien.coachId === coach.id && lien.statut === 'active',
  )!;
  const adresseTiers = jeu.donnees.usagers.find((usager) => usager.id === tiers.id)!.courriel;
  const marqueMessage = 'Message synthétique QA ' + randomUUID();
  const marqueBilan = 'Bilan synthétique QA ' + randomUUID();
  const [pageAthlete, pageCoach, pageAncien, pageTiers, pageVisiteur] = await Promise.all([
    ouvrir(athlete),
    ouvrir(coach),
    ouvrir(ancien),
    ouvrir(tiers),
    ouvrir(visiteur),
  ]);
  const cheminFil = prefixe + '/mon-espace/messages/' + athlete.id;
  await pageCoach.goto(cheminFil);
  await refuserTemoins(pageCoach, langue === 'en' ? 'Reject all' : 'Tout refuser');
  const message = pageCoach.locator('form').filter({ has: pageCoach.locator('textarea[name="texte"]') });
  await message.locator('textarea').fill(marqueMessage);
  verifierTexte(await soumettre(pageCoach, message), t('coaching.thread.sent'), adresseTiers);
  await expect(pageCoach.getByRole('status').filter({ hasText: t('coaching.thread.sent') })).toBeVisible();
  expect(
    (await stockage.lire((depots) => depots.messagesCoach.duFil(athlete.id, coach.id))).filter(
      ({ texte }) => texte === marqueMessage,
    ),
  ).toHaveLength(1);
  for (const page of [pageAncien, pageTiers, pageVisiteur]) {
    const lecture = await page.request.get(cheminFil, { maxRedirects: 0 });
    expect((await lecture.text()).includes(marqueMessage)).toBe(false);
  }

  const cheminBilan = prefixe + '/mon-espace/recuperation';
  await pageTiers.goto(cheminBilan);
  await expect(pageTiers.locator('select[name="fatigue"]')).toHaveCount(0);
  await accorderConsentement(athlete.id, 'recuperation', langue, { stockage });
  await pageAthlete.goto(cheminBilan);
  await refuserTemoins(pageAthlete, langue === 'en' ? 'Reject all' : 'Tout refuser');
  const bilan = pageAthlete.locator('form').filter({ has: pageAthlete.locator('select[name="fatigue"]') });
  await bilan.locator('select[name="fatigue"]').selectOption('3');
  await bilan.locator('textarea[name="note"]').fill(marqueBilan);
  verifierTexte(await soumettre(pageAthlete, bilan), t('recovery.saved'), adresseTiers);
  await expect(pageAthlete.getByRole('status').filter({ hasText: t('recovery.saved') })).toBeVisible();
  expect(
    (await stockage.lire((depots) => depots.bilansRecuperation.deAthlete(athlete.id))).filter(
      ({ note }) => note === marqueBilan,
    ),
  ).toHaveLength(1);

  const json = '/mon-espace/export';
  const html = '/mon-espace/export/lisible?lang=' + langue;
  for (const adresse of [json, html]) {
    const copie = await pageAthlete.request.get(adresse);
    expect(copie.status()).toBe(200);
    expect(copie.headers()['cache-control']).toContain('no-store');
    const texte = await copie.text();
    verifierTexte(texte, marqueBilan, adresseTiers);
    expect(texte.includes(athlete.jeton!)).toBe(false);
    const copieTiers = await pageTiers.request.get(adresse);
    expect(copieTiers.status()).toBe(200);
    expect((await copieTiers.text()).includes(marqueBilan)).toBe(false);
    expect((await pageVisiteur.request.get(adresse)).status()).toBe(401);
  }

  await terminerMonCoaching(athlete.id, suivi.id, { stockage });
  const texteApresFin = 'Message volontaire après la fin du suivi';
  await message.locator('textarea').fill(texteApresFin);
  verifierTexte(await soumettre(pageCoach, message), t('coaching.thread.closed'), adresseTiers);
  expect(
    (await stockage.lire((depots) => depots.messagesCoach.duFil(athlete.id, coach.id))).some(
      ({ texte }) => texte === texteApresFin,
    ),
  ).toBe(false);

  await pageAthlete.locator('details').filter({ has: bilan }).locator('summary').click();
  await bilan.locator('textarea[name="note"]').fill('Saisie synthétique à retirer');
  await bilan.locator('select[name="fatigue"]').selectOption('4');
  expect(await retirerConsentement(athlete.id, 'recuperation', { stockage })).toBe(true);
  const refus = await soumettre(pageAthlete, bilan);
  verifierTexte(refus, t('recovery.consentRequired'), adresseTiers);
  expect(refus.includes(marqueBilan)).toBe(false);
  expect(await stockage.lire((depots) => depots.bilansRecuperation.deAthlete(athlete.id))).toEqual([]);
  for (const adresse of [json, html]) {
    const copie = await pageAthlete.request.get(adresse);
    expect(copie.status()).toBe(200);
    expect((await copie.text()).includes(marqueBilan)).toBe(false);
  }
});

test('réponses et écritures de la boucle athlète : profil, plan, objectif et import', async ({ banc }, info) => {
  test.setTimeout(90_000);
  const { jeu, ouvrir, stockage } = banc;
  const membre = parRole(jeu, 'membre sans lien');
  const autreCompte = parRole(jeu, 'athlète suivi');
  const [page, autre, visiteur] = await Promise.all([
    ouvrir(membre),
    ouvrir(autreCompte),
    ouvrir(parRole(jeu, 'visiteur')),
  ]);
  await verifierBoucleAthlete({
    page,
    autre,
    visiteur,
    langue: info.project.name === 'mobile' ? 'en' : 'fr',
    stockage,
    usagerId: membre.id,
    adresseAutre: jeu.donnees.usagers.find((usager) => usager.id === autreCompte.id)!.courriel,
  });
});
