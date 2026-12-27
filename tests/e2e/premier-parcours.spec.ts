import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { allerAuClavier, refuserTemoins, verifierAccessibilite } from './controles';
import { PORT_LANGUES_E2E } from './serveurs';

// Vrai compte, vrai formulaire et journal ; aucun accès ou mutation simulés pour le panneau.
const LIBELLES = {
  fr: {
    prefixe: '',
    refuser: 'Tout refuser',
    pseudo: 'Pseudo public',
    courriel: 'Courriel',
    motDePasse: 'Mot de passe',
    pays: 'Pays ou région de résidence',
    naissance: 'Date de naissance',
    accord: /politique de confidentialité/,
    inscription: 'Créer mon compte',
    profil: 'Renseigner mon profil de coureur',
    objectif: 'Objectif',
    volume: 'Volume hebdomadaire (minutes)',
    sauvegarderProfil: 'Enregistrer le profil',
    confirmeProfil: /Profil de coureur enregistré|Profil enregistré/,
    titreSortie: 'Titre',
    distance: 'Distance (km)',
    duree: 'Durée',
    sauvegarderSortie: 'Enregistrer la sortie',
    profilAbsent: /Profil de coureur\s*: à renseigner\./,
    profilEnregistre: /Profil de coureur\s*: enregistré\./,
    sortieAbsente: /Première sortie\s*: à ajouter ou à importer\./,
    sortieEnregistree: /Première sortie\s*: enregistrée au journal\./,
    facultatif: /Un plan reste facultatif/,
    creerPlan: 'Créer un plan d’exemple',
    continuer: 'Continuer',
    generer: "Générer le plan d'exemple",
    sauvegarderPlan: 'Enregistrer dans Mon espace',
    confirmePlan: 'Plan enregistré dans Mon espace.',
  },
  en: {
    prefixe: '/en',
    refuser: 'Reject all',
    pseudo: 'Public username',
    courriel: 'Email',
    motDePasse: 'Password',
    pays: 'Country or region of residence',
    naissance: 'Date of birth',
    accord: /I have read the privacy policy/,
    inscription: 'Create my account',
    profil: 'Set up my runner profile',
    objectif: 'Goal',
    volume: 'Weekly volume (minutes)',
    sauvegarderProfil: 'Save the profile',
    confirmeProfil: 'Runner profile saved.',
    titreSortie: 'Title (optional)',
    distance: 'Distance (km)',
    duree: 'Duration',
    sauvegarderSortie: 'Save the run',
    profilAbsent: 'Runner profile: not saved yet.',
    profilEnregistre: 'Runner profile: saved.',
    sortieAbsente: 'First session: add or import it.',
    sortieEnregistree: 'First session: saved in your log.',
    facultatif: 'A plan is optional.',
    creerPlan: 'Create a sample plan',
    continuer: 'Continue',
    generer: 'Generate the sample plan',
    sauvegarderPlan: 'Save to My space',
    confirmePlan: 'Plan saved to My space.',
  },
} as const;

type Langue = keyof typeof LIBELLES;

async function ouvrir(browser: Browser, testInfo: TestInfo, langue: Langue) {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: langue === 'en' ? 'en-CA' : 'fr-CA',
    baseURL: langue === 'en' ? `http://localhost:${PORT_LANGUES_E2E}` : testInfo.project.use.baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  return { contexte, page: await contexte.newPage() };
}

async function inscrire(page: Page, langue: Langue, pseudo: string) {
  const t = LIBELLES[langue];
  await page.goto(`${t.prefixe}/compte/inscription`);
  await refuserTemoins(page, t.refuser);
  await page.getByLabel(t.pseudo).fill(pseudo);
  await page.getByLabel(t.courriel).fill(`${pseudo}@example.test`);
  await page.getByLabel(t.motDePasse).fill(randomBytes(12).toString('base64url'));
  await page.getByLabel(t.pays).selectOption('CA-QC');
  await page.getByLabel(t.naissance).fill('1990-05-20');
  await page.getByLabel(t.accord).check();
  await page.getByRole('button', { name: t.inscription }).click();
  await expect(page).toHaveURL(new RegExp(`${t.prefixe}/mon-espace$`));
}

async function verifierActions(page: Page, langue: Langue, principale: string) {
  const prefixe = LIBELLES[langue].prefixe;
  const actions = page.getByTestId('actions-jour');
  await expect(actions.locator('a.btn--primary')).toHaveCount(1);
  await expect(actions.locator('a.btn--primary')).toHaveAttribute('href', `${prefixe}${principale}`);
  for (const chemin of [
    '/mon-espace/sorties/nouvelle',
    '/outils/import',
    '/mon-espace/plans',
    '/mon-espace/coaching',
    '/mon-espace/intelligence',
  ]) {
    await expect(actions.locator(`a[href="${prefixe}${chemin}"]`)).toHaveCount(1);
  }
}

async function enregistrerSortie(page: Page, langue: Langue, titre: string) {
  const t = LIBELLES[langue];
  await page.getByLabel(t.titreSortie).fill(titre);
  await page.getByLabel(t.distance).fill(langue === 'fr' ? '5,5' : '5.5');
  await page.getByLabel(t.duree, { exact: true }).fill('30:00');
  const sauvegarder = page.getByRole('button', { name: t.sauvegarderSortie, exact: true });
  await expect(sauvegarder).toBeVisible();
  await sauvegarder.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
}

async function verifierGabarits(page: Page) {
  const taille = page.viewportSize();
  if (!taille) throw new Error('Gabarit absent');
  try {
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await verifierAccessibilite(page);
      await expect(page.getByTestId('actions-jour').locator('a.btn--primary')).toBeVisible();
    }
  } finally {
    await page.setViewportSize(taille);
  }
}

for (const langue of ['fr', 'en'] as const) {
  test(`premier parcours ${langue} : profil, vraie sortie, plan facultatif, séparation des comptes`, async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(180_000);
    const t = LIBELLES[langue];
    const suffixe = randomBytes(3).toString('hex');
    const a = await ouvrir(browser, testInfo, langue);
    const b = await ouvrir(browser, testInfo, langue);
    const panneau = a.page.getByTestId('premier-parcours');
    const panneauB = b.page.getByTestId('premier-parcours');
    const espace = `${t.prefixe}/mon-espace`;
    const titreA = `Sortie UX A ${suffixe}`;
    try {
      await inscrire(a.page, langue, `test-uxa-${suffixe}`);
      await inscrire(b.page, langue, `test-uxb-${suffixe}`);
      await expect(panneau).toHaveAttribute('data-etape', 'profil');
      await expect(panneau).toContainText(t.profilAbsent);
      await expect(panneau).toContainText(t.sortieAbsente);
      await expect(panneauB).toHaveAttribute('data-etape', 'profil');
      await verifierActions(a.page, langue, '/mon-espace/onboarding');
      await verifierGabarits(a.page);

      // La seule CTA prioritaire mène réellement au profil, y compris au clavier.
      await a.page.goto(espace);
      const cible = a.page.getByRole('link', { name: t.profil, exact: true });
      await allerAuClavier(a.page, cible);
      await a.page.keyboard.press('Enter');
      await expect(a.page).toHaveURL(new RegExp(`${espace}/onboarding$`));
      await a.page.getByLabel(t.objectif, { exact: true }).fill(`10 km ${suffixe}`);
      await a.page.getByLabel(t.volume).fill('150');
      await a.page.getByRole('button', { name: t.sauvegarderProfil, exact: true }).click();
      await expect(a.page.getByRole('status').filter({ hasText: t.confirmeProfil })).toBeVisible();
      await a.page.goto(espace);
      await expect(panneau).toHaveAttribute('data-etape', 'sortie');
      await expect(panneau).toContainText(t.profilEnregistre);
      await expect(panneau).toContainText(t.sortieAbsente);
      await verifierActions(a.page, langue, '/mon-espace/sorties/nouvelle');
      await a.page.getByTestId('actions-jour').locator(`a[href="${t.prefixe}/outils/import"]`).click();
      await expect(a.page).toHaveURL(new RegExp(`${t.prefixe}/outils/import$`));
      await a.page.goto(espace);
      await a.page.getByTestId('actions-jour').locator('a.btn--primary').click();
      await enregistrerSortie(a.page, langue, titreA);
      await a.page.goto(espace);
      await expect(panneau).toHaveAttribute('data-etape', 'plan-facultatif');
      await expect(panneau).toContainText(t.facultatif);
      await expect(a.page.getByRole('main').getByRole('link', { name: titreA }).first()).toBeVisible();
      await verifierActions(a.page, langue, '/mon-espace/sorties/nouvelle');
      await verifierGabarits(a.page);

      // Le journal de B ne reçoit rien de A. B peut ajouter avant de créer son profil.
      await b.page.goto(espace);
      await expect(panneauB).toContainText(t.sortieAbsente);
      await expect(b.page.getByRole('main').getByText(titreA, { exact: true })).toHaveCount(0);
      await b.page.getByTestId('actions-jour').locator(`a[href="${espace}/sorties/nouvelle"]`).click();
      await enregistrerSortie(b.page, langue, `Sortie UX B ${suffixe}`);
      await b.page.goto(espace);
      await expect(panneauB).toHaveAttribute('data-etape', 'profil');
      await expect(panneauB).toContainText(t.sortieEnregistree);
      await verifierActions(b.page, langue, '/mon-espace/onboarding');

      // A choisit librement un plan d'exemple. Aucune planification créée par Mon espace lui-même.
      await a.page.getByTestId('actions-jour').locator(`a[href="${espace}/plans"]`).click();
      await expect(a.page).toHaveURL(new RegExp(`${espace}/plans$`));
      await a.page.getByRole('link', { name: t.creerPlan, exact: true }).click();
      await a.page.getByRole('button', { name: t.continuer, exact: true }).click();
      await a.page.getByRole('button', { name: t.generer, exact: true }).click();
      await a.page.getByRole('button', { name: t.sauvegarderPlan, exact: true }).click();
      await expect(a.page.getByRole('status').filter({ hasText: t.confirmePlan })).toBeVisible();
      await a.page.goto(espace);
      await expect(panneau).toHaveCount(0);
      await verifierActions(a.page, langue, '/mon-espace/sorties/nouvelle');
      await verifierAccessibilite(a.page);
      await b.page.goto(espace);
      await expect(panneauB).toHaveAttribute('data-etape', 'profil');
      await expect(panneauB).toContainText(/(?:Plan facultatif|Optional plan)/);
    } finally {
      await a.contexte.close();
      await b.contexte.close();
    }
  });
}
