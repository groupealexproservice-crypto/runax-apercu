import { randomBytes, randomInt } from 'node:crypto';
import { devices, expect, test, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import pg from 'pg';
import { lignesConservation } from '../../lib/domain/conservation';
import { LIMITES_INTERVALLES } from '../../lib/domain/intervalles';
import { TEXTES_CONSENTEMENT } from '../../lib/domain/consentements';
import { REGLES_COMMUNAUTE_EN } from '../../lib/domain/moderation';
import { LIMITES_PLAN } from '../../lib/domain/plan';
import { LIMITE_PLANS_PAR_COMPTE } from '../../lib/domain/plans-enregistres';
import {
  PRIX_ABONNEMENT_HT_CENTS,
  TAUX_TPS,
  TAUX_TVQ,
  calculerTaxesQuebec,
  formaterMontant,
  formaterTaux,
  prixMensuel,
} from '../../lib/domain/taxes';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { localePath } from '../../lib/i18n/locales';
import { pagesTraduites } from '../../lib/i18n/pages';
import { sitePages } from '../../lib/navigation';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { attendreCourriel, lienDe } from './courriels';
import { FICHIER_GPX, gpxFictif } from './fichiers';
import { ouvrirPlus } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

/**
 * Interface en anglais (lib/i18n/pages.ts, proxy.ts). Le premier serveur des parcours garde la configuration livrée par
 * défaut, français seul ; le second publie l'anglais (RUNAX_LANGUES=fr,en, playwright.config.ts).
 */

const SERVEUR_ANGLAIS = `http://localhost:${PORT_LANGUES_E2E}`;
/** Bordure d'un champ à corriger (app/styles/components.css), dans le thème affiché. */
function bordureErreur(page: Page): Promise<string> {
  return page.evaluate(() => {
    const temoin = document.body.appendChild(document.createElement('i'));
    temoin.style.color = 'var(--erreur)';
    const { color } = getComputedStyle(temoin);
    temoin.remove();
    return color;
  });
}

/** Titre de l'accueil dans chaque langue. */
const SIGNATURE = {
  fr: 'Entraîne-toi mieux. Cours plus fort. Va plus loin.',
  en: 'Train smarter. Run stronger. Go further.',
};

/** Les cinq espaces du menu des membres, en anglais. Les autres pages sont dans « More » (membres.ts, ouvrirPlus). */
function menuEspace(page: Page): Locator {
  return page.getByRole('navigation', { name: 'My space', exact: true });
}

/** La page affichée est celle en cours dans « More » ; sur téléphone, le volet se referme ensuite. */
async function attendreDansPlus(page: Page, nom: string): Promise<void> {
  const plus = await ouvrirPlus(page);
  await expect(plus.getByRole('link', { name: nom, exact: true })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
}

/** Contexte avec une adresse distincte : les limites de tentatives ne se mélangent pas entre parcours. */
async function ouvrir(browser: Browser, testInfo: TestInfo, baseURL: string): Promise<Page> {
  const appareil = testInfo.project.name === 'mobile' ? devices['Pixel 7'] : devices['Desktop Chrome'];
  const contexte = await browser.newContext({
    ...appareil,
    locale: 'fr-CA',
    baseURL,
    extraHTTPHeaders: { 'x-forwarded-for': `198.51.100.${randomInt(1, 255)}` },
  });
  return contexte.newPage();
}

const enPostgres = () => process.env.RUNAX_STOCKAGE?.trim() === 'postgres';

/** Libellés sous chaque graphique de la page : assez grands pour se lire, et aucun ne touche le suivant. */
function libellesDesGraphiques(page: Page): Promise<{ lisibles: boolean; separes: boolean }[]> {
  return page.locator('main svg .axe').evaluateAll((axes) =>
    axes.map((axe) => {
      const cadres = [...axe.querySelectorAll('text')]
        .filter((texte) => getComputedStyle(texte).display !== 'none')
        .map((texte) => texte.getBoundingClientRect());
      return {
        lisibles: cadres.length > 0 && cadres.every((cadre) => cadre.height >= 10),
        separes: cadres.slice(1).every((cadre, rang) => cadre.left > cadres[rang]!.right),
      };
    }),
  );
}

async function inscrire(page: Page, pseudo: string, courriel = `${pseudo}@example.test`): Promise<void> {
  await page.goto('/compte/inscription');
  await refuserTemoins(page);
  await page.getByLabel('Pseudo public').fill(pseudo);
  await page.getByLabel('Courriel').fill(courriel);
  await page.getByLabel('Mot de passe').fill(randomBytes(12).toString('base64url'));
  await page.getByLabel('Pays ou région de résidence').selectOption('CA-QC');
  await page.getByLabel('Date de naissance').fill('1990-05-20');
  await page.getByLabel(/politique de confidentialité/).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/mon-espace$/);
}

/** Inscription sur la page anglaise : les courriels du compte partent en anglais. Renvoie le mot de passe. */
async function inscrireEnAnglais(page: Page, pseudo: string): Promise<string> {
  const motDePasse = randomBytes(12).toString('base64url');
  await page.goto('/en/compte/inscription');
  await refuserTemoins(page, 'Reject all');
  await page.getByLabel('Public username').fill(pseudo);
  await page.getByLabel('Email').fill(`${pseudo}@example.test`);
  await page.getByLabel('Password').fill(motDePasse);
  await page.getByLabel('Country or region of residence').selectOption('CA-QC');
  await page.getByLabel('Date of birth').fill('1990-05-20');
  await page.getByLabel(/I have read the privacy policy/).check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await expect(page).toHaveURL(/\/en\/mon-espace$/);
  return motDePasse;
}

test.describe('Anglais non publié (configuration par défaut)', () => {
  test('/en répond 404, en français, et le sélecteur n’offre aucun lien vers l’anglais', async ({ page }) => {
    const reponse = await page.goto('/en');
    expect(reponse?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
    await page.goto('/');
    await expect(page.locator('header .lang-sw')).toContainText('FR');
    await expect(page.locator('header .lang-sw')).not.toContainText('EN');
    await expect(page.locator('header .lang-sw')).not.toContainText('bientôt');
    await expect(page.locator('a[hreflang="en-CA"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  });
});

test.describe('Anglais publié (RUNAX_LANGUES=fr,en)', () => {
  test.use({ baseURL: SERVEUR_ANGLAIS });

  // Pages traduites publiques, à adresse fixe. Celles de Mon espace, privées, et les adresses variables (une sortie
  // partagée, un membre) ont leur parcours.
  for (const chemin of pagesTraduites('en').filter((page) => !/^\/mon-espace(\/|$)|\[/.test(page))) {
    const adresse = localePath('en', chemin);
    test(`${adresse} répond 200, en anglais, sans violation WCAG 2.2 AA`, async ({ page }) => {
      const reponse = await page.goto(adresse);
      expect(reponse?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await verifierAccessibilite(page);
    });
  }

  test('accueil anglais : textes, liens, adresse canonique et versions liées', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.en);
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
    await expect(page).toHaveTitle('RUNAX — Learn to run, train with method');
    // Les liens vers une page traduite restent en anglais ; les autres mènent à la page française, signalée.
    await expect(page.locator('header a.hdr__logo')).toHaveAttribute('href', '/en');
    const apprendre = page.locator('header .hdr__nav a[href="/en/apprendre"]');
    await expect(apprendre).toHaveText('Learn');
    await expect(apprendre).not.toHaveAttribute('hreflang');
    const sante = page.locator('header .hdr__nav a[href="/en/sante"]');
    await expect(sante).toHaveText('Health');
    await expect(sante).not.toHaveAttribute('hreflang');
    const communaute = page.locator('header .hdr__nav a[href="/en/communaute"]');
    await expect(communaute).toHaveText('Community');
    await expect(communaute).not.toHaveAttribute('hreflang');
    const coach = page.locator('footer a[href="/athlete-et-coach"]');
    await expect(coach).toHaveAttribute('hreflang', 'fr-CA');
    await expect(coach).toContainText('Athlete and coach');
    await expect(coach.locator('.visually-hidden')).toHaveText('(in French)');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute('href', /:\d+\/?$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en-CA"]')).toHaveAttribute('href', /\/en$/);
    await expect(page.locator('footer')).toContainText('Privacy');
    await expect(page.locator('footer')).not.toContainText('English coming soon');
  });

  test('la langue vient de l’adresse : un en-tête de langue envoyé par le navigateur est écrasé', async ({ page }) => {
    await page.setExtraHTTPHeaders({ 'x-runax-langue': 'en' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.fr);
  });

  test('le sélecteur passe d’une langue à l’autre, page entière comprise', async ({ page }) => {
    await page.goto('/');
    await refuserTemoins(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.fr);
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.en);
    await expect(page.locator('header .lang-sw [aria-current="true"]')).toHaveText(/English/);
    await page.getByRole('link', { name: 'Français' }).click();
    await expect(page).toHaveURL(new RegExp(`${PORT_LANGUES_E2E}/$`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('un lien vers une page non traduite mène à la page française, chargée en entier', async ({ page }) => {
    await page.goto('/en');
    await refuserTemoins(page, 'Reject all');
    await page
      .locator('footer')
      .getByRole('link', { name: /^Athlete and coach/ })
      .click();
    await expect(page).toHaveURL(/\/athlete-et-coach$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('filet de sécurité : une adresse changée sans chargement vers une autre langue recharge la page', async ({
    page,
  }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    // L'application doit être prête : en démarrant, Next.js remet l'adresse de la page chargée.
    await refuserTemoins(page, 'Reject all');
    // history.pushState change l'adresse et usePathname sans rien charger (Next.js les relie) : la mise en page
    // resterait anglaise autour d'une adresse française. Le gardien recharge la page, une fois.
    await page.evaluate(() => window.history.pushState(null, '', '/apprendre'));
    await expect(page).toHaveURL(/\/apprendre$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeAttached();
  });

  test('une page non traduite répond 404 sous /en, en anglais, avec un lien vers la version française', async ({
    page,
  }) => {
    const reponse = await page.goto('/en/athlete-et-coach');
    expect(reponse?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('link', { name: 'Read the French version' })).toHaveAttribute(
      'href',
      '/athlete-et-coach',
    );
    await verifierAccessibilite(page);
    const inconnue = await page.goto('/en/cette-page-nexiste-pas');
    expect(inconnue?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('link', { name: 'Read the French version' })).toHaveCount(0);
  });

  test('le bandeau de témoins et l’assistant sont en anglais', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('section.cookie').getByRole('heading')).toHaveText('Cookies');
    await page.getByText('Customize', { exact: true }).click();
    await expect(page.getByText('Audience measurement', { exact: true })).toBeVisible();
    await expect(page.getByText('Hide details', { exact: true })).toBeVisible();
    await verifierAccessibilite(page);
    await refuserTemoins(page, 'Reject all');
    await page.getByRole('button', { name: /^Assistant/ }).click();
    await expect(page.getByText(/The assistant is not enabled yet/)).toBeVisible();
    await page.getByRole('searchbox').fill('massage');
    const resultat = page.locator('.assistant-results a').first();
    await expect(resultat).toHaveAttribute('href', '/en/sante/recuperation-et-auto-massage');
    await expect(resultat).toContainText('Recovery and self-massage');
    await expect(resultat).not.toHaveAttribute('hreflang');
    await page.getByRole('searchbox').fill('free group');
    const sortie = page.locator('.assistant-results a').first();
    await expect(sortie).toHaveAttribute('href', '/en/communaute/sortie-montreal');
    await expect(sortie).toContainText('Free group run in Montréal');
    await expect(sortie).not.toHaveAttribute('hreflang');
    // Titre anglais de la carte du site, même si la page elle-même reste en français ; le lien mène à elle, signalé.
    await page.getByRole('searchbox').fill('palmarès');
    const coach = page.locator('.assistant-results a').first();
    await expect(coach).toHaveAttribute('href', '/athlete-et-coach');
    await expect(coach).toHaveAttribute('hreflang', 'fr-CA');
    await expect(coach).toContainText('Athlete and coach');
    // Le générateur de plan est traduit (« Générateur de plan en anglais ») : le lien mène à sa page anglaise.
    await page.getByRole('searchbox').fill('questionnaire');
    const generateur = page.locator('.assistant-results a').first();
    await expect(generateur).toHaveAttribute('href', '/en/entrainement/plans');
    await expect(generateur).not.toHaveAttribute('hreflang');
    await expect(generateur).toContainText('Create a plan (sample)');
    // L'import d'une sortie est traduit (« Import en anglais ») : le lien mène à sa page anglaise.
    await page.getByRole('searchbox').fill('garmin');
    const importer = page.locator('.assistant-results a').first();
    await expect(importer).toHaveAttribute('href', '/en/outils/import');
    await expect(importer).not.toHaveAttribute('hreflang');
    await expect(importer).toContainText('Import a run (GPX, TCX, FIT)');
    // Un mot français trouve aussi la page ; traduite, elle mène à sa version anglaise.
    await page.getByRole('searchbox').fill('fractionné');
    const cours = page.locator('.assistant-results a').first();
    await expect(cours).toHaveAttribute('href', '/en/apprendre/cours/fractionne-sur-piste');
    await expect(cours).toContainText('Track intervals');
    await expect(cours).not.toHaveAttribute('hreflang');
    // La recherche lit aussi les titres anglais ; une page traduite mène à sa version anglaise.
    await page.getByRole('searchbox').fill('subscription');
    const abonnement = page.locator('.assistant-results a').first();
    await expect(abonnement).toHaveAttribute('href', '/en/abonnement');
    await expect(abonnement).toContainText('Human coaching');
    await expect(abonnement).not.toHaveAttribute('hreflang');
  });

  test('se déconnecter depuis une page anglaise ramène à l’accueil anglais', async ({ browser }, testInfo) => {
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    try {
      await inscrire(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await page.goto('/en');
      if (testInfo.project.name === 'mobile') {
        await page.getByRole('button', { name: 'Open the menu' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click();
      } else {
        await page.locator('header .hdr__act').getByRole('button', { name: 'Sign out' }).click();
      }
      // La connexion est traduite : le lien de l'en-tête reste en anglais.
      await expect(page.locator('header a[href="/en/compte/connexion"]').first()).toBeAttached();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.en);
    } finally {
      await page.context().close();
    }
  });

  test('pages légales en anglais : traduction signalée, version française liée, durées et règles du code', async ({
    page,
  }) => {
    await page.goto('/en/legal/confidentialite');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Privacy policy · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy policy');
    await expect(
      page.getByText('Template to be validated by a lawyer before publication. Translation to be reviewed.'),
    ).toBeVisible();
    const versionFrancaise = page.getByRole('link', { name: 'French version' });
    await expect(versionFrancaise).toHaveAttribute('href', '/legal/confidentialite');
    await expect(versionFrancaise).toHaveAttribute('hreflang', 'fr-CA');
    await expect(page.getByRole('listitem').filter({ hasText: lignesConservation('en')[0] })).toBeVisible();
    // Fil d'Ariane : l'accueil et le plan du site, traduits, restent en anglais.
    const fil = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(fil.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    const planDuSite = fil.getByRole('link', { name: 'Site map' });
    await expect(planDuSite).toHaveAttribute('href', '/en/plan-du-site');
    await expect(planDuSite).not.toHaveAttribute('hreflang');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/legal\/confidentialite$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute(
      'href',
      /:\d+\/legal\/confidentialite$/,
    );
    await expect(page.locator('footer a[href="/en/legal/conditions"]')).toBeAttached();

    await page.goto('/en/legal/conditions');
    const regle = REGLES_COMMUNAUTE_EN.respect;
    await expect(
      page.getByRole('listitem').filter({ hasText: `${regle.libelle}: ${regle.description}` }),
    ).toBeVisible();

    // La mention santé suit la langue de la page, et son lien aussi.
    await page.goto('/en/legal/avertissement-sante');
    const mention = page.getByRole('note');
    await expect(mention).toContainText(
      'General information; if you have pain or an injury, see a health professional.',
    );
    await expect(mention.getByRole('link', { name: 'Read the health notice' })).toHaveAttribute(
      'href',
      '/en/legal/avertissement-sante',
    );

    // La version française se charge en entier, et renvoie à la version anglaise.
    await page.goto('/en/legal/confidentialite');
    await page.getByRole('link', { name: 'French version' }).click();
    await expect(page).toHaveURL(/:\d+\/legal\/confidentialite$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Politique de confidentialité');
    await expect(page.locator('link[rel="alternate"][hreflang="en-CA"]')).toHaveAttribute(
      'href',
      /\/en\/legal\/confidentialite$/,
    );
  });

  test('rubrique RUNAX en anglais : plan du site, questions fréquentes, contact, abonnement aux montants calculés', async ({
    page,
  }) => {
    // Plan du site : titres anglais ; une page non traduite mène à la page française, signalée comme telle.
    await page.goto('/en/plan-du-site');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Site map · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Site map');
    await expect(page.locator('.page-hero .lead')).toHaveText(
      `${sitePages.length} published pages, by section. Pages marked FR are in French.`,
    );
    // Une seule zone de navigation dans la page : celles du pied de page portent déjà le nom des rubriques.
    const plan = page.getByRole('navigation', { name: 'Site map', exact: true });
    const rubrique = (titre: string) =>
      plan.locator('.card').filter({ has: page.getByRole('heading', { level: 2, name: titre, exact: true }) });
    const confidentialite = rubrique('Legal').getByRole('link', { name: 'Privacy policy' });
    await expect(confidentialite).toHaveAttribute('href', '/en/legal/confidentialite');
    await expect(confidentialite).not.toHaveAttribute('hreflang');
    // Le chronomètre, l'import d'une sortie et le générateur de plan sont traduits (« Outils en anglais », « Import
    // en anglais », « Générateur de plan en anglais ») : leurs liens restent en anglais.
    const entrainement = rubrique('Train');
    const chronometre = entrainement.getByRole('link', { name: 'Stopwatch', exact: true });
    await expect(chronometre).toHaveAttribute('href', '/en/outils/chronometre');
    await expect(chronometre).not.toHaveAttribute('hreflang');
    const importer = entrainement.getByRole('link', { name: 'Import a run (GPX, TCX, FIT)', exact: true });
    await expect(importer).toHaveAttribute('href', '/en/outils/import');
    await expect(importer).not.toHaveAttribute('hreflang');
    const generateur = entrainement.getByRole('link', { name: 'Create a plan (sample)', exact: true });
    await expect(generateur).toHaveAttribute('href', '/en/entrainement/plans');
    await expect(generateur).not.toHaveAttribute('hreflang');
    // La page Athlète et coach n'est pas traduite (palmarès à valider) : son lien mène à la page française, signalé.
    const coach = plan.getByRole('link', { name: /^Athlete and coach/ });
    await expect(coach).toHaveAttribute('hreflang', 'fr-CA');
    await expect(coach.locator('.visually-hidden')).toHaveText('(in French)');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/plan-du-site$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute(
      'href',
      /:\d+\/plan-du-site$/,
    );

    // Questions fréquentes : traduction signalée, prix tiré du code.
    await page.goto('/en/faq');
    await expect(page).toHaveTitle('Frequently asked questions · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently asked questions');
    await expect(
      page.getByText(`Human coaching, at ${prixMensuel('en')} per month before tax, is not on sale yet`),
    ).toBeVisible();
    await expect(page.getByText('No app is published on the App Store or on Google Play.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'French version' })).toHaveAttribute('href', '/faq');

    // Contact : même étiquette d'attente qu'en français, lien du pied de page en anglais.
    await page.goto('/en/contact');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Write to RUNAX');
    await expect(page.getByText('Form coming soon')).toBeVisible();
    await expect(page.locator('footer a[href="/en/contact"]')).toBeAttached();

    // Abonnement : montants calculés par le code, écrits à l'anglaise ; paiement toujours désactivé.
    await page.goto('/en/abonnement');
    await expect(page).toHaveTitle('Human coaching · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Human coaching');
    const taxes = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
    const tableau = page.getByRole('table', { name: 'Monthly price breakdown' });
    const lignes: [string, number][] = [
      ['Human coaching, before tax', taxes.htCents],
      [`GST (${formaterTaux(TAUX_TPS, 'en')})`, taxes.tpsCents],
      [`QST (${formaterTaux(TAUX_TVQ, 'en')}), calculated on the price before taxes`, taxes.tvqCents],
      ['Total per month, taxes included', taxes.ttcCents],
    ];
    for (const [ligne, cents] of lignes) {
      await expect(tableau.getByRole('row', { name: ligne })).toContainText(formaterMontant(cents, 'en'));
    }
    await expect(tableau.getByRole('row', { name: /^Total per month/ })).toContainText('CA$40.24');
    await expect(page.getByText('Payment not activated')).toBeVisible();
    await expect(page.getByText('No card is requested')).toBeVisible();
    await expect(page.locator('header a[href="/en/abonnement"]').first()).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/abonnement$/);

    // La page française garde ses textes et ses montants à la québécoise, et renvoie à la version anglaise.
    await page.goto('/abonnement');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Coaching humain');
    await expect(
      page.getByRole('table', { name: 'Détail du prix mensuel' }).getByRole('row', { name: /^Total par mois/ }),
    ).toContainText('40,24');
    await expect(page.locator('link[rel="alternate"][hreflang="en-CA"]')).toHaveAttribute('href', /\/en\/abonnement$/);
  });

  test('outils en anglais : rubrique, chronomètre au centième, minuteur et allure écrits à l’anglaise', async ({
    page,
  }) => {
    // Page de la rubrique : le générateur de plan est traduit, son lien reste en anglais ; la durée du plan vient du
    // code.
    await page.goto('/en/entrainement');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Train with method · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Train with method');
    await expect(page.locator('main a[href="/en/entrainement/plans"]')).not.toHaveAttribute('hreflang');
    await expect(page.locator('main a[href="/entrainement/plans"]')).toHaveCount(0);
    await expect(page.locator('main')).toContainText(
      `a plan of ${LIMITES_PLAN.semainesMin} to ${LIMITES_PLAN.semainesMax} weeks`,
    );
    await expect(page.locator('main a[href="/en/outils"]')).toBeVisible();

    // Page Outils : les quatre outils sont traduits, leurs liens restent en anglais.
    await page.goto('/en/outils');
    await expect(page).toHaveTitle('Tools for runners · RUNAX');
    await expect(page.locator('main a[href="/en/outils/chronometre"]')).not.toHaveAttribute('hreflang');
    await expect(page.locator('main a[href="/en/outils/import"]')).toHaveCount(1);
    await expect(page.locator('main a[href="/en/outils/import"]')).not.toHaveAttribute('hreflang');
    await expect(page.locator('main a[href="/outils/import"]')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/entrainement"]')).toHaveText(
      'Train',
    );

    // Chronomètre : centièmes après un point, écart signé.
    await page.goto('/en/outils/chronometre');
    await expect(page).toHaveTitle('Stopwatch · RUNAX');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/outils\/chronometre$/);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/outils"]')).toHaveText(
      'Tools',
    );
    const commandes = page.getByRole('group', { name: 'Stopwatch controls' });
    await commandes.getByRole('button', { name: 'Start' }).click();
    await commandes.getByRole('button', { name: 'Lap' }).click();
    await commandes.getByRole('button', { name: 'Lap' }).click();
    await commandes.getByRole('button', { name: 'Pause' }).click();
    await expect(commandes.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(page.getByRole('timer', { name: 'Elapsed time' })).toHaveText(/^\d+:\d{2}\.\d{2}$/);
    const tours = page.getByRole('table', { name: 'Recorded laps' });
    await expect(tours.locator('tbody tr')).toHaveCount(2);
    await expect(tours.locator('tbody tr').nth(1).locator('td').nth(3)).toHaveText(/^[+−]\d+:\d{2}\.\d{2}$/);

    // Minuteur : message d'erreur et durée totale en anglais, bornes du code.
    await page.goto('/en/outils/intervalles');
    await page.getByLabel('Effort (seconds)').fill('2');
    await expect(page.locator('main [role="alert"]')).toHaveText(
      `The effort must last between ${LIMITES_INTERVALLES.effortSec.min} seconds and 1 hour.`,
    );
    await page.getByLabel('Effort (seconds)').fill('30');
    await expect(page.locator('main [role="alert"]')).toHaveCount(0);
    await expect(page.locator('main')).toContainText('Estimated total time: 8:00.');

    // Allure : vitesse avec un point décimal, distances nommées en anglais.
    await page.goto('/en/outils/allure');
    await expect(page).toHaveTitle('Pace calculator and prediction · RUNAX');
    await page.getByLabel('Time achieved').fill('25:00');
    await expect(page.locator('.outil__resultat').first()).toHaveText('5:00 /km');
    await expect(page.locator('.outil__resultat').nth(1)).toHaveText('12.0 km/h');
    const estimations = page.getByRole('table', { name: 'Estimates for other distances (Riegel method)' });
    await expect(estimations).toContainText('Half marathon');
    await expect(estimations).toContainText('1,500 m');
    const temps = page.getByLabel('Time achieved');
    for (const invalide of ['vingt', '9'.repeat(309), '72:00:01', '0']) {
      await temps.fill(invalide);
      await expect(page.locator('main [role="alert"]')).toHaveText(
        'Time not recognized or out of range (1 second to 72 hours). Enter, for example, 25:00 or 1:23:45.',
      );
      await expect(temps).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('.outil__resultat')).toHaveCount(0);
      await expect(estimations).toHaveCount(0);
    }
    await temps.fill('25:00');
    await expect(page.locator('main [role="alert"]')).toHaveCount(0);
    await expect(estimations).toContainText('Half marathon');

    // La page française garde ses nombres à la française.
    await page.goto('/outils/allure');
    await page.getByLabel('Temps réalisé').fill('25:00');
    await expect(page.locator('.outil__resultat').nth(1)).toHaveText('12,0 km/h');
    await expect(page.getByRole('table')).toContainText('Semi-marathon');
  });

  test('cours et vidéothèque en anglais : rubrique, fiche, données structurées, recherche et liens vers les fiches', async ({
    page,
  }) => {
    // Rubrique Apprendre : les cartes mènent aux fiches anglaises et à la vidéothèque anglaise.
    await page.goto('/en/apprendre');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Learn to run · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn to run');
    await expect(page.locator('main a[href="/en/videos"]')).toHaveText('Video library');
    const carte = page.getByRole('main').getByRole('link', { name: 'Progress without injury', exact: true });
    await expect(carte).toHaveAttribute('href', '/en/apprendre/cours/progresser-sans-se-blesser');
    await carte.click();

    // Fiche de cours : titre, mention santé et version française liée ; données structurées dans sa langue.
    await expect(page).toHaveURL(/\/en\/apprendre\/cours\/progresser-sans-se-blesser$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Progress without injury: training load');
    await expect(page.getByRole('note')).toContainText('General information; if you have pain or an injury');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/apprendre"]')).toHaveText(
      'Learn',
    );
    const versionFrancaise = page.getByRole('link', { name: 'French version' });
    await expect(versionFrancaise).toHaveAttribute('href', '/apprendre/cours/progresser-sans-se-blesser');
    await expect(versionFrancaise).toHaveAttribute('hreflang', 'fr-CA');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/en\/apprendre\/cours\/progresser-sans-se-blesser$/,
    );
    const donnees = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}') as {
      name?: string;
      url?: string;
      inLanguage?: string;
    };
    expect(donnees.name).toBe('Progress without injury: training load');
    expect(donnees.inLanguage).toBe('en-CA');
    expect(donnees.url).toMatch(/\/en\/apprendre\/cours\/progresser-sans-se-blesser$/);

    // Vidéothèque : textes, thèmes et recherche en anglais ; chaque carte renvoie à sa fiche écrite.
    await page.goto('/en/videos');
    await expect(page).toHaveTitle('Video library · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Video library');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/videos$/);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/apprendre"]')).toHaveText(
      'Learn',
    );
    const etat = page.locator('main [role="status"]');
    await expect(etat).toHaveText(
      '9 of 9 planned items. No RUNAX video is published for now: each item leads to its written guide.',
    );
    await expect(page.locator('main h2').first()).toHaveText('Methods from around the world: what to take from them');
    await page.getByRole('searchbox', { name: 'Search' }).fill('intervals');
    await expect(etat).toContainText('1 of 9 planned items.');
    const intervalles = page.getByRole('article').filter({ hasText: 'Track intervals' });
    await expect(intervalles).toContainText('Target length: 6 min · Steeplechase and track · Intermediate');
    const fiche = intervalles.getByRole('link', { name: 'Read the written guide' });
    await expect(fiche).toHaveAttribute('href', '/en/apprendre/cours/fractionne-sur-piste');
    await expect(fiche).not.toHaveAttribute('hreflang');
    // Le même texte sur chaque carte : le titre de la carte décrit le lien.
    await expect(fiche).toHaveAccessibleDescription('Track intervals');
    // Une fiche de la rubrique Santé, traduite elle aussi, mène à sa version anglaise.
    await page.getByRole('searchbox', { name: 'Search' }).fill('');
    await page.getByLabel('Topic').selectOption({ label: 'Strength training' });
    await expect(etat).toContainText('1 of 9 planned items.');
    const renforcement = page
      .getByRole('article')
      .filter({ hasText: 'Strength training for runners' })
      .getByRole('link', { name: 'Read the written guide' });
    await expect(renforcement).toHaveAttribute('href', '/en/sante/renforcement');
    await expect(renforcement).not.toHaveAttribute('hreflang');
    await expect(renforcement).toHaveAccessibleDescription('Strength training for runners');
    await page.getByLabel('Topic').selectOption({ label: 'All topics' });
    await page.getByRole('searchbox', { name: 'Search' }).fill('fractionné');
    await expect(page.getByText('No item matches these filters. Try another word, or remove a filter.')).toBeVisible();

    // La vidéothèque française renvoie aussi chaque carte à sa fiche écrite.
    await page.goto('/videos');
    await expect(page.locator('main [role="status"]')).toHaveText(
      "9 sur 9 contenus prévus. Aucune vidéo RUNAX n'est publiée pour l'instant : chaque contenu renvoie à sa fiche écrite.",
    );
    await expect(
      page
        .getByRole('article')
        .filter({ hasText: 'Fractionné sur piste' })
        .getByRole('link', { name: 'Lire la fiche écrite' }),
    ).toHaveAttribute('href', '/apprendre/cours/fractionne-sur-piste');
  });

  test('santé en anglais : rubrique, fiche à valider par un kinésithérapeute, mention santé et version française', async ({
    page,
  }) => {
    // Rubrique Santé : information générale ; les cartes mènent aux fiches anglaises, deux portent la mention à valider.
    await page.goto('/en/sante');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Runner health · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Runner health');
    await expect(page.getByRole('note')).toContainText('General information; if you have pain or an injury');
    await expect(page.getByRole('note')).not.toContainText('physiotherapist');
    const carte = page.getByRole('article').filter({ hasText: 'Strength training for runners' });
    await expect(carte).toContainText('To be validated by a physiotherapist');
    await expect(page.getByRole('article').filter({ hasText: 'Mobility' })).not.toContainText('physiotherapist');
    const lien = carte.getByRole('link', { name: 'Strength training for runners' });
    await expect(lien).toHaveAttribute('href', '/en/sante/renforcement');
    await expect(lien).not.toHaveAttribute('hreflang');
    await lien.click();

    // Fiche à valider : étiquette, mention santé complète dans la langue de la page, fil d'Ariane, version française.
    await expect(page).toHaveURL(/\/en\/sante\/renforcement$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Strength training for runners');
    await expect(page.getByText('To be validated by a physiotherapist', { exact: true })).toBeVisible();
    const mention = page.getByRole('note');
    await expect(mention).toContainText(
      'General information; if you have pain or an injury, see a health professional. Content to be validated by a physiotherapist.',
    );
    await expect(mention.getByRole('link', { name: 'Read the health notice' })).toHaveAttribute(
      'href',
      '/en/legal/avertissement-sante',
    );
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/sante"]')).toHaveText(
      'Runner health',
    );
    const versionFrancaise = page.getByRole('link', { name: 'French version' });
    await expect(versionFrancaise).toHaveAttribute('href', '/sante/renforcement');
    await expect(versionFrancaise).toHaveAttribute('hreflang', 'fr-CA');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/sante\/renforcement$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute(
      'href',
      /:\d+\/sante\/renforcement$/,
    );

    // Une fiche d'information générale n'a que la mention courte.
    await page.goto('/en/sante/prevenir-les-blessures');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Preventing injuries');
    await expect(page.getByRole('note')).toContainText('General information; if you have pain or an injury');
    await expect(page.getByRole('note')).not.toContainText('physiotherapist');

    // La version française se charge en entier et garde sa mention à valider.
    await page.goto('/en/sante/renforcement');
    await page.getByRole('link', { name: 'French version' }).click();
    await expect(page).toHaveURL(/:\d+\/sante\/renforcement$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Renforcement du coureur');
    await expect(page.getByRole('note')).toContainText('kinésithérapeute');
  });

  test('communauté en anglais, sans session : invitation, règles, sortie de Montréal à confirmer et version française', async ({
    page,
  }) => {
    await page.goto('/en/communaute');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Community · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The RUNAX community');
    const principal = page.getByRole('main');
    await expect(principal.getByText(/^The feed is for signed-in members\./)).toBeVisible();
    // Les pages des comptes sont traduites : la connexion ramène au fil, en anglais.
    await expect(principal.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/en/compte/inscription',
    );
    await expect(principal.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
      'href',
      '/en/compte/connexion?suite=/communaute',
    );
    await expect(page.getByRole('heading', { level: 2, name: 'Community rules' })).toBeVisible();
    await expect(principal.locator('.liste-regles li')).toHaveCount(4);
    await expect(principal.locator('.liste-regles')).toContainText('Data imported from Strava is never shown');
    // La sortie de groupe garde sa marque « à confirmer » ; son lien mène à la page anglaise.
    const montreal = page.locator('section[aria-labelledby="montreal-titre"]');
    await expect(montreal.getByRole('heading')).toHaveText('Group run in Montréal');
    await expect(montreal.locator('.badge--confirm')).toHaveText('To be confirmed');
    const details = montreal.getByRole('link', { name: 'See the details to be confirmed' });
    await expect(details).toHaveAttribute('href', '/en/communaute/sortie-montreal');
    await expect(details).not.toHaveAttribute('hreflang');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/communaute$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute('href', /:\d+\/communaute$/);
    await details.click();

    // Page de la sortie de Montréal : rien d'annoncé comme décidé, mention santé, fil d'Ariane, version française.
    await expect(page).toHaveURL(/\/en\/communaute\/sortie-montreal$/);
    await expect(page).toHaveTitle('Free group run in Montréal · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free group run in Montréal');
    await expect(page.getByText('To be confirmed', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Still to be confirmed' })).toBeVisible();
    await expect(page.getByText('Registration is not open yet.', { exact: false })).toBeVisible();
    await expect(page.getByRole('note')).toContainText('General information; if you have pain or an injury');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/communaute"]')).toHaveText(
      'Community',
    );
    await verifierAccessibilite(page);
    const versionFrancaise = page.getByRole('link', { name: 'French version' });
    await expect(versionFrancaise).toHaveAttribute('href', '/communaute/sortie-montreal');
    await expect(versionFrancaise).toHaveAttribute('hreflang', 'fr-CA');
    await versionFrancaise.click();
    await expect(page).toHaveURL(/:\d+\/communaute\/sortie-montreal$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sortie gratuite à Montréal');
  });

  test('communauté en anglais, membre sans sortie partagée : fil vide, liens vers Mon espace en anglais', async ({
    browser,
  }, testInfo) => {
    test.skip(
      enPostgres(),
      'Parcours joué sur le fichier JSON seulement : sur PostgreSQL, la base est commune aux deux serveurs et le fil ' +
        'contient les sorties partagées par les autres parcours.',
    );
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    try {
      await inscrireEnAnglais(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await page.goto('/en/communaute');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(
        page.getByText('No shared runs yet. Runs appear here when a member chooses to share them.'),
      ).toBeVisible();
      await expect(page.getByRole('main').getByRole('link', { name: 'Create an account' })).toHaveCount(0);
      // Le journal et la nouvelle sortie, dans Mon espace, sont traduits : leurs liens restent en anglais.
      const ajouter = page.getByRole('main').getByRole('link', { name: 'Add a run', exact: true });
      await expect(ajouter).toHaveAttribute('href', '/en/mon-espace/sorties/nouvelle');
      await expect(ajouter).not.toHaveAttribute('hreflang');
      const journal = page.getByRole('main').getByRole('link', { name: 'My log', exact: true });
      await expect(journal).toHaveAttribute('href', '/en/mon-espace/sorties');
      await expect(journal).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(page);
    } finally {
      await page.context().close();
    }
  });

  test('communauté en anglais : une sortie partagée avec consentement apparaît dans le fil ; sa page se lit, se salue et se commente en anglais, puis son auteur est bloqué', async ({
    browser,
  }, testInfo) => {
    test.skip(
      !enPostgres(),
      'Parcours joué sur PostgreSQL seulement : partager exige une adresse confirmée, et le second serveur ne traite ' +
        'pas la file des courriels ; avec PostgreSQL, la file est commune et le premier serveur l’envoie.',
    );
    testInfo.setTimeout(180_000);
    const auteur = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const lecteur = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const suffixe = randomBytes(3).toString('hex');
    const pseudo = `test-langue-${suffixe}`;
    const pseudoLecteur = `test-lecteur-${suffixe}`;
    const titre = `Sortie de test ${suffixe}`;
    const commentaire = `Test comment ${suffixe}, nice run!`;
    try {
      // L'auteur s'inscrit en anglais et confirme son adresse ; le courriel est en anglais.
      await inscrireEnAnglais(auteur, pseudo);
      const message = await attendreCourriel(`${pseudo}@example.test`, '/compte/verifier#jeton=');
      expect(message.sujet).toBe('Confirm your RUNAX email address');
      await auteur.goto(`/en${lienDe(message, '/compte/verifier')}`);
      await auteur.getByRole('button', { name: 'Confirm my address' }).click();
      await expect(auteur.getByRole('status').filter({ hasText: 'Address confirmed' })).toBeVisible();
      // La page Sécurité, en anglais, date la confirmation à l'anglaise ; l'avis « à confirmer » a disparu.
      await auteur.goto('/en/mon-espace/securite');
      await expect(auteur.getByText(/^Address confirmed on [A-Z][a-z]+ \d{1,2}, \d{4}\.$/)).toBeVisible();
      await expect(auteur.getByRole('note').filter({ hasText: 'Address not confirmed yet.' })).toHaveCount(0);

      // La sortie se saisit et se partage sur les pages anglaises de Mon espace, avec l'accord ; réponses en anglais.
      await auteur.goto('/en/mon-espace/sorties/nouvelle');
      await auteur.getByLabel('Run date').fill('2026-11-15');
      await auteur.getByLabel('Run type').selectOption('longue');
      await auteur.getByLabel('Title (optional)').fill(titre);
      await auteur.getByLabel('Distance (km)').fill('10.2');
      await auteur.getByLabel('Duration', { exact: true }).fill('52:30');
      await auteur.getByRole('button', { name: 'Save the run' }).click();
      await expect(auteur).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      const sortieId = auteur.url().split('/').pop() ?? '';
      await auteur.getByLabel('Shared with signed-in members').check();
      await auteur.getByLabel(/^I understand that the title/).check();
      await auteur.getByRole('button', { name: 'Save visibility' }).click();
      await expect(
        auteur.getByRole('status').filter({ hasText: 'Run shared with members in the community feed.' }),
      ).toBeVisible();
      // Rechargée : la date du partage en anglais ; la page de la sortie dans la communauté suit la langue.
      await auteur.reload();
      await expect(
        auteur.getByText(/^Shared with signed-in members since [A-Z][a-z]+ \d{1,2}, \d{4}\.$/),
      ).toBeVisible();
      const adresseSortie = `/en/communaute/sorties/${sortieId}`;
      const voir = auteur.getByRole('link', { name: 'View the run in the community', exact: true });
      await expect(voir).toHaveAttribute('href', adresseSortie);
      await expect(voir).not.toHaveAttribute('hreflang');
      // Retirée du fil, puis partagée de nouveau : chaque réponse est en anglais.
      await auteur.getByLabel('Private: only in my log').check();
      await auteur.getByRole('button', { name: 'Save visibility' }).click();
      await expect(
        auteur.getByRole('status').filter({ hasText: 'Run removed from the feed. It stays visible only in your log.' }),
      ).toBeVisible();
      await auteur.reload();
      await auteur.getByLabel('Shared with signed-in members').check();
      await auteur.getByLabel(/^I understand that the title/).check();
      await auteur.getByRole('button', { name: 'Save visibility' }).click();
      await expect(
        auteur.getByRole('status').filter({ hasText: 'Run shared with members in the community feed.' }),
      ).toBeVisible();

      // Un autre membre, inscrit en anglais, voit la carte en anglais ; titre et pseudo restent ceux de l'auteur.
      await inscrireEnAnglais(lecteur, pseudoLecteur);
      await lecteur.goto('/en/communaute');
      const carte = lecteur.getByRole('article').filter({ hasText: titre });
      await expect(carte.locator('.carte-sortie__meta')).toHaveText('Long run · November 15, 2026');
      await expect(carte.locator('dt')).toHaveText(['Distance', 'Duration', 'Pace']);
      await expect(carte.locator('dd')).toHaveText(['10.2 km', '52:30', '5:09 /km']);
      await expect(carte.locator('.carte-sortie__pied')).toContainText(`by ${pseudo}`);
      await expect(carte.locator('.carte-sortie__pied')).toContainText('· 0 kudos · 0 comments');
      // Profil fermé : le pseudo ne mène nulle part. Ouvert, il mène à la page du profil, dans la langue.
      const profil = carte.locator('.carte-sortie__pied a');
      await expect(profil).toHaveCount(0);
      await auteur.goto('/en/mon-espace/profil');
      await auteur.getByLabel('Make my profile visible to signed-in members').check();
      await auteur.getByRole('button', { name: 'Save the profile' }).click();
      await expect(auteur.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
      await lecteur.reload();
      await expect(profil).toHaveAttribute('href', `/en/communaute/membres/${pseudo}`);
      await expect(profil).not.toHaveAttribute('hreflang');
      const lien = carte.getByRole('link', { name: titre, exact: true });
      await expect(lien).toHaveAttribute('href', adresseSortie);
      await expect(lien).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(lecteur);
      await lien.click();
      await expect(lecteur).toHaveURL(new RegExp(`${adresseSortie}$`));
      await expect(lecteur.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(lecteur).toHaveTitle('Community run · RUNAX');
      await expect(lecteur.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(lecteur.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(lecteur.getByText(`By ${pseudo} · November 15, 2026`, { exact: true })).toBeVisible();
      await expect(lecteur.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText([
        'Home',
        'Community',
      ]);
      const principal = lecteur.getByRole('main');
      await expect(principal.locator('.resume-grille li')).toHaveText([
        '10.2 kmDistance',
        '52:30Duration',
        '5:09 /kmAverage pace',
        '—Elevation gain',
      ]);

      // Bravo donné, puis retiré : la page reste en anglais, et le compte suit.
      const bravo = principal.getByRole('button', { name: 'Give kudos', exact: true });
      await expect(bravo).toHaveAttribute('aria-pressed', 'false');
      await bravo.click();
      await expect(bravo).toHaveAttribute('aria-pressed', 'true');
      await expect(principal.getByText('1 kudos received', { exact: true })).toBeVisible();
      await bravo.click();
      await expect(bravo).toHaveAttribute('aria-pressed', 'false');
      await expect(principal.getByText('0 kudos received', { exact: true })).toBeVisible();
      await expect(lecteur).toHaveURL(new RegExp(`${adresseSortie}$`));

      // Commentaire vide, puis envoyé avant la confirmation de l'adresse : refus en anglais, et le texte reste.
      const texte = principal.getByLabel('Your comment');
      const publier = principal.getByRole('button', { name: 'Post the comment', exact: true });
      await expect(principal.getByText('No comments yet.', { exact: true })).toBeVisible();
      await publier.click();
      await expect(principal.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(texte).toHaveAttribute('aria-invalid', 'true');
      await expect(texte).toHaveAccessibleDescription(/Write a comment before sending it\./);
      await verifierAccessibilite(lecteur);
      await texte.fill(commentaire);
      await publier.click();
      await expect(principal.getByRole('alert').filter({ hasText: 'First confirm your email address' })).toBeVisible();
      await expect(texte).toHaveValue(commentaire);
      const demande = await attendreCourriel(`${pseudoLecteur}@example.test`, '/compte/verifier#jeton=');
      await lecteur.goto(`/en${lienDe(demande, '/compte/verifier')}`);
      await lecteur.getByRole('button', { name: 'Confirm my address' }).click();
      await expect(lecteur.getByRole('status').filter({ hasText: 'Address confirmed' })).toBeVisible();

      // Publié, il apparaît sans recharger la page, et le champ se vide ; l'auteur de la sortie le lit aussi.
      await lecteur.goto(adresseSortie);
      await texte.fill(commentaire);
      await publier.click();
      await expect(principal.getByRole('status').filter({ hasText: 'Comment posted.' })).toBeVisible();
      await expect(texte).toHaveValue('');
      await expect(principal.getByRole('heading', { name: 'Comments (1)', exact: true })).toBeVisible();
      const publies = principal.getByRole('listitem').filter({ hasText: commentaire });
      await expect(publies.locator('.commentaire__entete')).toHaveText(
        new RegExp(`^${pseudoLecteur} · [A-Z][a-z]+ \\d{1,2}, \\d{4}$`),
      );
      await verifierAccessibilite(lecteur);
      await auteur.goto(adresseSortie);
      const recu = auteur.getByRole('main').getByRole('listitem').filter({ hasText: commentaire });
      await expect(recu.getByText('Report this comment', { exact: true })).toBeVisible();
      await expect(auteur.getByRole('button', { name: 'Give kudos' })).toHaveCount(0);
      await expect(auteur.getByRole('heading', { name: 'Report or block' })).toHaveCount(0);

      // Le commentaire supprimé, la page revient dans la langue.
      await publies.getByRole('button', { name: 'Delete this comment', exact: true }).click();
      await expect(principal.getByRole('heading', { name: 'Comments (0)', exact: true })).toBeVisible();
      await expect(principal.getByText(commentaire)).toHaveCount(0);
      await expect(lecteur).toHaveURL(new RegExp(`${adresseSortie}$`));

      // Bloquer l'auteur ferme sa sortie : retour au fil anglais, qui le confirme et ne la montre plus.
      await principal.getByRole('button', { name: `Block ${pseudo}`, exact: true }).click();
      await expect(lecteur).toHaveURL(/\/en\/communaute\?avis=membre-bloque$/);
      await expect(lecteur.getByRole('status').filter({ hasText: 'Member blocked:' })).toBeVisible();
      await expect(lecteur.getByRole('article').filter({ hasText: titre })).toHaveCount(0);
      expect((await lecteur.goto(adresseSortie))?.status()).toBe(404);
      await expect(lecteur.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    } finally {
      await auteur.context().close();
      await lecteur.context().close();
    }
  });

  test('profil d’un membre en anglais : signalement refusé puis envoyé sous la raison choisie, blocage, retour au fil et déblocage', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(150_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const vise = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const suffixe = randomBytes(3).toString('hex');
    const pseudoVise = `test-langue-${suffixe}`;
    const presentation = `Test bio ${suffixe}.`;
    const adresse = `/en/communaute/membres/${pseudoVise}`;
    const principal = page.getByRole('main');
    const DATE = '[A-Z][a-z]+ \\d{1,2}, \\d{4}';
    try {
      // 1. Un membre ouvre son profil, puis change de pseudo : le lien vers sa page publique suit chaque enregistrement,
      // sans recharger la page.
      const premierPseudo = `test-avant-${suffixe}`;
      await inscrireEnAnglais(vise, premierPseudo);
      await vise.goto('/en/mon-espace/profil');
      const publique = vise.getByRole('link', { name: 'see how other members see it', exact: true });
      await expect(publique).toHaveCount(0);
      await vise.getByLabel('Bio', { exact: true }).fill(presentation);
      await vise.getByLabel('Make my profile visible to signed-in members').check();
      await vise.getByRole('button', { name: 'Save the profile' }).click();
      await expect(vise.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
      await expect(publique).toHaveAttribute('href', `/en/communaute/membres/${premierPseudo}`);
      await vise.getByLabel('Public username').fill(pseudoVise);
      await vise.getByRole('button', { name: 'Save the profile' }).click();
      await expect(publique).toHaveAttribute('href', adresse);

      // Sa page publique mène à Mon profil, sans signalement ni blocage.
      await publique.click();
      await expect(vise).toHaveURL(new RegExp(`${adresse}$`));
      await expect(vise.getByText('This is your public page.')).toBeVisible();
      await expect(vise.getByRole('link', { name: 'Edit my profile', exact: true })).toHaveAttribute(
        'href',
        '/en/mon-espace/profil',
      );
      await expect(vise.getByRole('heading', { name: 'Report or block' })).toHaveCount(0);

      // 2. Un autre membre lit la page en anglais ; la présentation reste telle qu'écrite.
      await inscrireEnAnglais(page, `test-lecteur-${suffixe}`);
      await page.goto(adresse);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('Member profile · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(pseudoVise);
      await expect(page.getByText(presentation, { exact: true })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'Community']);
      await expect(principal.getByText(new RegExp(`^Member since ${DATE}\\.$`))).toBeVisible();
      await expect(principal.getByText('No shared runs yet.', { exact: true })).toBeVisible();

      // 3. Signaler : aucune raison n'est choisie d'avance ; chaque refus se lit sous son champ, dans la langue.
      await principal.getByText('Report this profile', { exact: true }).click();
      const raison = principal.getByLabel('Reason for the report');
      const precisions = principal.getByLabel('Details (required if “Other reason”)');
      const envoyer = principal.getByRole('button', { name: 'Send the report', exact: true });
      await expect(raison.locator('option')).toHaveText([
        'Choose a reason',
        'Inappropriate or offensive content',
        'Harassment or threat',
        'Personal information published',
        'Spam or advertising',
        'Other reason',
      ]);
      await expect(raison).toHaveValue('');
      await envoyer.click();
      await expect(principal.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(raison).toHaveAttribute('aria-invalid', 'true');
      await expect(raison).toHaveCSS('border-top-color', await bordureErreur(page));
      await expect(raison).toHaveAccessibleDescription('Choose the reason for the report.');
      await raison.selectOption({ label: 'Other reason' });
      await envoyer.click();
      await expect(precisions).toHaveAttribute('aria-invalid', 'true');
      await expect(precisions).toHaveCSS('border-top-color', await bordureErreur(page));
      await expect(precisions).toHaveAccessibleDescription('Explain the reason for the report, in a few words.');
      await expect(raison).not.toHaveAttribute('aria-invalid');
      // La raison choisie reste : le second envoi ne part pas sous une autre.
      await expect(raison).toHaveValue('autre');
      await verifierAccessibilite(page);
      await precisions.fill('Test text: details of the report.');
      await envoyer.click();
      await expect(
        principal.getByRole('status').filter({ hasText: 'Thank you. The report has been sent to the RUNAX team.' }),
      ).toBeVisible();
      await expect(raison).toHaveValue('');
      await expect(precisions).toHaveValue('');
      await raison.selectOption({ label: 'Spam or advertising' });
      await envoyer.click();
      await expect(
        principal.getByRole('status').filter({ hasText: 'You have already reported this content.' }),
      ).toBeVisible();
      await page.goto('/en/mon-espace/moderation');
      const envoyes = page.getByRole('table', { name: 'Reports sent, most recent first' });
      await expect(envoyes.getByRole('row')).toHaveCount(2);
      await expect(envoyes.getByRole('row').nth(1).getByRole('cell').nth(2)).toHaveText('Other reason');

      // 4. Bloquer ferme la page du membre : retour au fil, qui le confirme et dit où débloquer.
      await page.goto(adresse);
      await principal.getByRole('button', { name: `Block ${pseudoVise}`, exact: true }).click();
      await expect(page).toHaveURL(/\/en\/communaute\?avis=membre-bloque$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      const avis = page.getByRole('status').filter({ hasText: 'Member blocked:' });
      await expect(avis).toHaveText(
        'Member blocked: you no longer see their runs, comments or profile, and they no longer see yours. You can unblock them in My profile.',
      );
      await verifierAccessibilite(page);
      expect((await page.goto(adresse))?.status()).toBe(404);
      await page.goBack();
      await avis.getByRole('link', { name: 'My profile', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/profil#bloques-titre$/);
      const bloques = page.getByRole('region', { name: 'Blocked members' });
      await expect(bloques.getByText(pseudoVise, { exact: true })).toBeVisible();
      await bloques.getByRole('button', { name: 'Unblock', exact: true }).click();
      await expect(bloques.getByText('No blocked members.', { exact: true })).toBeVisible();
      expect((await page.goto(adresse))?.status()).toBe(200);
    } finally {
      await page.context().close();
      await vise.context().close();
    }
  });

  test('Mon espace en anglais : tableau de bord, menu, journal, nouvelle sortie, page de la sortie, partage refusé, modification et suppression', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(150_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const suffixe = randomBytes(3).toString('hex');
    const pseudo = `test-langue-${suffixe}`;
    const titre = `Sortie de test ${suffixe}`;
    try {
      // 1. Sans session, la page demandée renvoie à la connexion anglaise.
      await page.goto('/en/mon-espace/sorties');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fsorties$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');

      // 2. Tableau de bord, après l'inscription en anglais : adresse à confirmer, journal vide, menu dans la langue.
      await inscrireEnAnglais(page, pseudo);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('Today · RUNAX');
      // Hors indexation dans chaque langue, comme la page française.
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      // Le titre ne montre jamais le pseudo : le prénom, facultatif, se donne dans Mon profil.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello');
      const aConfirmer = page.getByRole('note').filter({ hasText: 'Confirm your email address' });
      await expect(aConfirmer).toContainText('to share your runs and comment in the community');
      // La page Sécurité est traduite : le lien y mène en anglais, sans marque « FR ».
      const nouveauLien = aConfirmer.getByRole('link', { name: 'Get a new link', exact: true });
      await expect(nouveauLien).toHaveAttribute('href', '/en/mon-espace/securite');
      await expect(nouveauLien).not.toHaveAttribute('hreflang');
      await expect(page.getByText('No runs yet.', { exact: true })).toBeVisible();
      await expect(page.getByText('0 shared with members', { exact: true })).toBeVisible();
      for (const [nom, adresse] of [
        ['My saved plans', '/en/mon-espace/plans'],
        ['My coaching', '/en/mon-espace/coaching'],
      ] as const) {
        const lien = page.getByTestId('actions-jour').getByRole('link', { name: nom, exact: true });
        await expect(lien).toHaveAttribute('href', adresse);
        await expect(lien).not.toHaveAttribute('hreflang');
      }
      const menu = menuEspace(page);
      await expect(menu.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('aria-current', 'page');
      for (const [nom, adresse] of [
        ['Training', '/en/mon-espace/plans'],
        ['Activities', '/en/mon-espace/sorties'],
        ['Insights', '/en/mon-espace/performance'],
      ] as const) {
        const onglet = menu.getByRole('link', { name: nom, exact: true });
        await expect(onglet).toHaveAttribute('href', adresse);
        await expect(onglet).not.toHaveAttribute('hreflang');
      }
      await expect(menu.getByRole('link', { name: 'Community', exact: true })).toHaveAttribute(
        'href',
        '/en/communaute',
      );
      const plus = await ouvrirPlus(page);
      // L'action du jour et le lien du menu ont chacun la même destination anglaise.
      const suiviCoach = plus.getByRole('link', { name: 'My coaching', exact: true });
      await expect(suiviCoach).toHaveAttribute('href', '/en/mon-espace/coaching');
      await expect(suiviCoach).not.toHaveAttribute('hreflang');
      await expect(plus.getByRole('link', { name: 'New run', exact: true })).not.toHaveAttribute('hreflang');
      await expect(plus.getByRole('link', { name: 'Security', exact: true })).toHaveAttribute(
        'href',
        '/en/mon-espace/securite',
      );
      // Les pages encore en français seulement sont signalées ; toutes les autres s'ouvrent en anglais.
      for (const [nom, adresse] of [
        ['Privacy', '/en/mon-espace/confidentialite'],
        ['Moderation', '/en/mon-espace/moderation'],
      ] as const) {
        await expect(plus.getByRole('link', { name: nom, exact: true })).toHaveAttribute('href', adresse);
      }
      // Depuis #141, toutes les pages du menu s'ouvrent en anglais.
      expect(
        await menu.locator('a[hreflang]:visible').evaluateAll((liens) => liens.map((a) => a.getAttribute('href'))),
      ).toEqual([]);
      await page.keyboard.press('Escape');
      await verifierAccessibilite(page);

      // 3. Journal vide, puis nouvelle sortie : formulaire et refus du serveur en anglais.
      await page.goto('/en/mon-espace/sorties');
      await expect(page).toHaveTitle('My log · RUNAX');
      await expect(page.getByText('0 runs. Each run stays private until you share it.')).toBeVisible();
      await expect(page.getByText(/^No runs yet\. Add your first run or import the summary/)).toBeVisible();
      await expect(menuEspace(page).getByRole('link', { name: 'Activities', exact: true })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(page.getByRole('main').getByRole('link', { name: 'Import a FIT, GPX or TCX file' })).toHaveAttribute(
        'href',
        '/en/outils/import',
      );
      await page.getByRole('main').getByRole('link', { name: 'Add a run', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/nouvelle$/);
      await expect(page).toHaveTitle('New run · RUNAX');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('New run');
      await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute(
        'href',
        '/en/mon-espace/sorties',
      );
      await page.getByRole('button', { name: 'Save the run' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(page.getByText('Enter a distance between 0.1 and 300 km, for example 10.2.')).toBeVisible();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/nouvelle$/);
      await verifierAccessibilite(page);

      // 4. Sortie enregistrée : sa page en anglais, chiffres et date écrits à l'anglaise, fil d'Ariane anglais.
      await page.getByLabel('Run date').fill('2026-11-15');
      await page.getByLabel('Run type').selectOption('longue');
      await page.getByLabel('Title (optional)').fill(titre);
      await page.getByLabel('Distance (km)').fill('10.2');
      await page.getByLabel('Duration', { exact: true }).fill('52:30');
      await page.getByLabel('Perceived effort, from 1 to 10 (optional)').fill('6');
      await page.getByRole('button', { name: 'Save the run' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      const sortieId = page.url().split('/').pop() ?? '';
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('Run details · RUNAX');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(page.getByText('November 15, 2026 · 10.2 km · 52:30')).toBeVisible();
      const resume = page.locator('.resume-grille li');
      await expect(resume.locator('span')).toHaveText([
        'Distance',
        'Duration',
        'Average pace',
        'Elevation gain',
        'Perceived effort',
        'Load (effort × minutes)',
        'Kudos received',
        'Comments',
      ]);
      // La charge est l'effort multiplié par la durée en minutes : 6 × 52,5.
      await expect(resume.locator('strong')).toHaveText(['10.2 km', '52:30', '5:09 /km', '—', '6/10', '315', '0', '0']);
      await expect(page.getByText('Source: entered by hand.')).toBeVisible();
      await expect(page.getByText('Private: only in your log.')).toBeVisible();
      const fil = page.getByRole('navigation', { name: 'Breadcrumb' });
      await expect(fil.locator('a')).toHaveText(['Home', 'My space', 'My log']);
      await expect(fil.locator('a').nth(2)).toHaveAttribute('href', '/en/mon-espace/sorties');

      // 5. Partage : refusé sans la case, puis tant que l'adresse n'est pas confirmée ; chaque refus est en anglais.
      await page.getByLabel('Shared with signed-in members').check();
      await page.getByRole('button', { name: 'Save visibility' }).click();
      await expect(
        page.getByRole('alert').filter({ hasText: 'Tick the box to confirm sharing this run with members.' }),
      ).toBeVisible();
      await page.getByLabel('Shared with signed-in members').check();
      await page.getByLabel(/^I understand that the title/).check();
      await page.getByRole('button', { name: 'Save visibility' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'First confirm your email address' })).toBeVisible();
      await expect(page.getByText('Private: only in your log.')).toBeVisible();
      await verifierAccessibilite(page);

      // 6. Modification en anglais : Annuler ramène à la sortie ; l'enregistrement aussi, avec les nouveaux chiffres.
      await page.getByRole('main').getByRole('link', { name: 'Edit the run', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/en/mon-espace/sorties/${sortieId}/modifier$`));
      await expect(page).toHaveTitle('Edit the run · RUNAX');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit the run');
      await expect(page.getByLabel('Distance (km)')).toHaveValue('10.2');
      await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute(
        'href',
        `/en/mon-espace/sorties/${sortieId}`,
      );
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText([
        'Home',
        'My space',
        'My log',
        titre,
      ]);
      await verifierAccessibilite(page);
      await page.getByLabel('Distance (km)').fill('12.5');
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page).toHaveURL(new RegExp(`/en/mon-espace/sorties/${sortieId}$`));
      await expect(page.getByText('November 15, 2026 · 12.5 km · 52:30')).toBeVisible();

      // 7. Journal et tableau de bord : la sortie, en anglais, privée, liée à sa page anglaise.
      await page.goto('/en/mon-espace/sorties');
      await expect(page.getByText('1 run. Each run stays private until you share it.')).toBeVisible();
      const carte = page.getByRole('article').filter({ hasText: titre });
      await expect(carte.locator('.carte-sortie__meta')).toHaveText('Long run · November 15, 2026');
      await expect(carte.locator('dd')).toHaveText(['12.5 km', '52:30', '4:12 /km']);
      await expect(carte.locator('.carte-sortie__pied')).toHaveText('Private');
      await expect(carte.getByRole('link', { name: titre })).toHaveAttribute(
        'href',
        `/en/mon-espace/sorties/${sortieId}`,
      );
      await verifierAccessibilite(page);
      await page.goto('/en/mon-espace');
      await expect(page.getByText('12.5 km', { exact: true })).toBeVisible();
      await expect(page.getByRole('main').getByRole('link', { name: titre })).toHaveAttribute(
        'href',
        `/en/mon-espace/sorties/${sortieId}`,
      );
      await expect(page.getByText('November 15, 2026', { exact: true })).toBeVisible();

      // 8. La même sortie reste en français sur sa page française ; une sortie inconnue répond 404 en anglais.
      await page.goto(`/mon-espace/sorties/${sortieId}`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(page.getByText('Privée : seulement dans votre journal.')).toBeVisible();
      const inconnue = await page.goto('/en/mon-espace/sorties/sortie-inconnue');
      expect(inconnue?.status()).toBe(404);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');

      // 9. Suppression définitive : retour au journal anglais, vide.
      await page.goto(`/en/mon-espace/sorties/${sortieId}`);
      await page.getByText('Delete the run', { exact: true }).click();
      await expect(
        page.getByText('This deletes the run, its kudos and its comments. It cannot be undone.'),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Delete permanently' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties$/);
      await expect(page.getByText('0 runs. Each run stays private until you share it.')).toBeVisible();
    } finally {
      await page.context().close();
    }
  });

  test('Mon espace en anglais, deuxième partie : profil, membre débloqué, connexions et sécurité du compte', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(180_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const autre = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const pseudoAutre = `test-langue-${randomBytes(3).toString('hex')}`;
    try {
      // 1. Sans session, la page demandée renvoie à la connexion anglaise.
      await page.goto('/en/mon-espace/securite');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fsecurite$/);
      const motDePasse = await inscrireEnAnglais(page, pseudo);

      // 2. Profil : textes, refus du serveur et enregistrement en anglais ; la page publique suit la langue.
      await page.goto('/en/mon-espace/profil');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('My profile · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('My profile');
      await expect(
        page.getByText('Your profile is visible only if you open it to signed-in members. It is closed by default.'),
      ).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await attendreDansPlus(page, 'My profile');
      await expect(page.getByText('No blocked members.', { exact: true })).toBeVisible();
      await page.getByLabel('Public username').fill('x');
      await page.getByRole('button', { name: 'Save the profile' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(page.getByText(/^A username has 3 to 24 characters/)).toBeVisible();
      await page.getByLabel('Public username').fill(pseudo);
      await page.getByLabel('Bio', { exact: true }).fill('Test bio.');
      await page.getByLabel('Make my profile visible to signed-in members').check();
      await page.getByRole('button', { name: 'Save the profile' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
      await page.reload();
      await expect(page.getByLabel('Bio', { exact: true })).toHaveValue('Test bio.');
      const publique = page.getByRole('link', { name: 'see how other members see it', exact: true });
      await expect(publique).toHaveAttribute('href', `/en/communaute/membres/${pseudo}`);
      await expect(publique).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(page);

      // 3. Un autre membre ouvre son profil ; il est bloqué depuis sa page publique, puis débloqué depuis Mon profil :
      // chaque retour reste en anglais.
      await inscrireEnAnglais(autre, pseudoAutre);
      await autre.goto('/en/mon-espace/profil');
      await autre.getByLabel('Make my profile visible to signed-in members').check();
      await autre.getByRole('button', { name: 'Save the profile' }).click();
      await expect(autre.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
      await page.goto(`/en/communaute/membres/${pseudoAutre}`);
      await page.getByRole('button', { name: `Block ${pseudoAutre}`, exact: true }).click();
      await expect(page).toHaveURL(/\/en\/communaute\?avis=membre-bloque$/);
      await page.goto('/en/mon-espace/profil');
      const bloques = page.getByRole('region', { name: 'Blocked members' });
      await expect(bloques.getByText(pseudoAutre, { exact: true })).toBeVisible();
      await bloques.getByRole('button', { name: 'Unblock', exact: true }).click();
      await expect(bloques.getByText('No blocked members.', { exact: true })).toBeVisible();
      await expect(page).toHaveURL(/\/en\/mon-espace\/profil$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');

      // 4. Connexions : chaque fournisseur, son état et sa description en anglais ; l'import mène à la page anglaise.
      await page.goto('/en/mon-espace/connexions');
      await expect(page).toHaveTitle('Connections · RUNAX');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connections');
      await expect(
        page.getByText('No watch or app is connected automatically for now. File import works.'),
      ).toBeVisible();
      const cartes = page.getByRole('main').getByRole('article');
      // Le connecteur d'essai n'apparaît que sur un serveur de test : son secret vient de playwright.config.ts.
      await expect(cartes.getByRole('heading', { level: 2 })).toHaveText([
        'Test connector',
        'FIT, GPX or TCX file',
        'Strava',
        'Garmin Connect',
        'COROS',
        'Polar',
        'Suunto',
        'Apple HealthKit',
        'Android Health Connect',
        'Fitbit',
      ]);
      const ferme = 'Not connected: partner access required';
      await expect(cartes.locator('.badge')).toHaveText([
        'Not connected',
        'Available',
        ...[ferme, ferme, ferme, ferme, ferme],
        ...['Not planned', 'Not planned', ferme],
      ]);
      await expect(cartes.filter({ hasText: 'Strava' })).toContainText(
        'never be shared with other members or used by artificial intelligence',
      );
      const importer = page.locator('.espace__page').getByRole('link', { name: 'Import a file', exact: true });
      await expect(importer).toHaveAttribute('href', '/en/outils/import');
      await expect(importer).not.toHaveAttribute('hreflang');
      await expect(page.getByText(/^A provider is connected only after it has given its approval\./)).toBeVisible();
      await verifierAccessibilite(page);

      // 5. Sécurité : adresse à confirmer et nouveau lien ; chaque réponse du serveur est en anglais.
      await page.goto('/en/mon-espace/securite');
      await expect(page).toHaveTitle('Account security · RUNAX');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account security');
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await attendreDansPlus(page, 'Security');
      await expect(page.locator('p.adresse-courriel')).toHaveText(`${pseudo}@example.test`);
      await expect(page.getByRole('note').filter({ hasText: 'Address not confirmed yet.' })).toContainText(
        'Without a confirmed address, you cannot share your runs or comment in the community.',
      );
      await page.getByRole('button', { name: 'Get a new link', exact: true }).click();
      await expect(
        page
          .getByRole('status')
          .filter({ hasText: 'A new link will be sent in the next few minutes. It stays valid for 48 hours.' }),
      ).toBeVisible();

      // 6. Changement d'adresse : refusé avec un mauvais mot de passe, demandé, puis annulé ; l'adresse ne change pas.
      const formulaireAdresse = page.getByRole('form', { name: 'Change your address' });
      const nouvelle = `${pseudo}-nouvelle@example.test`;
      await expect(formulaireAdresse).toContainText('with a link valid for 7 days that lets you restore it');
      await formulaireAdresse.getByLabel('New email address').fill(nouvelle);
      await formulaireAdresse.getByLabel('Current password').fill(`${motDePasse}-faux`);
      await formulaireAdresse.getByRole('button', { name: 'Get a link at this address' }).click();
      await expect(
        formulaireAdresse.getByRole('alert').filter({ hasText: 'The current password is incorrect.' }),
      ).toBeVisible();
      await formulaireAdresse.getByLabel('New email address').fill(nouvelle);
      await formulaireAdresse.getByLabel('Current password').fill(motDePasse);
      await formulaireAdresse.getByRole('button', { name: 'Get a link at this address' }).click();
      await expect(
        page.getByRole('status').filter({
          hasText: `A confirmation link will be sent to ${nouvelle} in the next few minutes; it is valid for 24 hours.`,
        }),
      ).toBeVisible();
      await page.reload();
      const enAttente = page.getByRole('note').filter({ hasText: 'Address change pending.' });
      await expect(enAttente).toContainText(
        /^Address change pending\. On [A-Z][a-z]+ \d{1,2}, \d{4}, you asked to use /,
      );
      await expect(enAttente.locator('.adresse-courriel')).toHaveText(nouvelle);
      await expect(enAttente).toContainText(
        'Open the link sent to that address to confirm; until then, your account keeps the address above.',
      );
      await expect(page.locator('p.adresse-courriel')).toHaveText(`${pseudo}@example.test`);
      await verifierAccessibilite(page);
      await enAttente.getByRole('button', { name: 'Cancel this request' }).click();
      await expect(page.getByRole('note').filter({ hasText: 'Address change pending.' })).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole('note').filter({ hasText: 'Address change pending.' })).toHaveCount(0);

      // 7. Langue des courriels : l'anglais, choisi à l'inscription, puis le français ; l'indice dit que la langue
      // des pages se choisit à part.
      await expect(page.getByLabel('Language of account emails')).toHaveValue('en');
      await expect(
        page.getByText(
          'Address confirmation, password reset link and password change notice. The language of the pages is chosen separately, at the top of the page.',
        ),
      ).toBeVisible();
      await page.getByLabel('Language of account emails').selectOption('fr');
      await page.getByRole('button', { name: 'Save the language' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Email language saved.' })).toBeVisible();
      await page.reload();
      await expect(page.getByLabel('Language of account emails')).toHaveValue('fr');

      // 8. Mot de passe : refusé (mot de passe actuel faux, puis confirmation différente), puis changé ; cet appareil
      // reste connecté.
      const formulaireMotDePasse = page.getByRole('form', { name: 'Password', exact: true });
      const nouveau = randomBytes(12).toString('base64url');
      const remplirMotDePasse = async (actuel: string, confirmation: string) => {
        await formulaireMotDePasse.getByLabel('Current password').fill(actuel);
        await formulaireMotDePasse.getByLabel('New password', { exact: true }).fill(nouveau);
        await formulaireMotDePasse.getByLabel('Confirm the new password').fill(confirmation);
        await formulaireMotDePasse.getByRole('button', { name: 'Change the password' }).click();
      };
      await expect(formulaireMotDePasse).toContainText(
        'Your other devices will be signed out. This device stays signed in.',
      );
      await remplirMotDePasse(`${motDePasse}-faux`, nouveau);
      await expect(
        formulaireMotDePasse.getByRole('alert').filter({ hasText: 'The current password is incorrect.' }),
      ).toBeVisible();
      await remplirMotDePasse(motDePasse, `${nouveau}-autre`);
      await expect(formulaireMotDePasse.getByText('The two passwords do not match.')).toBeVisible();
      await remplirMotDePasse(motDePasse, nouveau);
      await expect(
        page.getByRole('status').filter({ hasText: /^Password changed\. Your other devices are signed out/ }),
      ).toBeVisible();
      await page.reload();
      await expect(page).toHaveURL(/\/en\/mon-espace\/securite$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account security');
      await verifierAccessibilite(page);

      // 9. La même page reste en français à son adresse française, avec le choix enregistré.
      await page.goto('/mon-espace/securite');
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sécurité du compte');
      await expect(page.getByLabel('Langue des courriels du compte')).toHaveValue('fr');
      await expect(page.getByText(/La langue des pages se choisit à part, en haut de la page\.$/)).toBeVisible();
    } finally {
      await page.context().close();
      await autre.context().close();
    }
  });

  test('Mon espace en anglais, troisième partie : confidentialité et données, accord « santé » en anglais, export, retrait et suppression du compte', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(180_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const sante = TEXTES_CONSENTEMENT.sante;
    /** Date et heure écrites à l'anglaise (« December 21, 2026 at 8:31 a.m. »). */
    const dateHeure = /^[A-Z][a-z]+ \d{1,2}, \d{4} at \d{1,2}:\d{2} [ap]\.m\.$/;
    try {
      // 1. Sans session, la page demandée renvoie à la connexion anglaise.
      await page.goto('/en/mon-espace/confidentialite');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fconfidentialite$/);
      const motDePasse = await inscrireEnAnglais(page, pseudo);

      // 2. La page en anglais : titres, aucun accord, texte de l'accord en anglais, liens dans la langue.
      await page.goto('/en/mon-espace/confidentialite');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('Privacy and data · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy and data');
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await attendreDansPlus(page, 'Privacy');
      const principal = page.getByRole('main');
      await expect(principal.getByRole('heading', { level: 2 })).toHaveText([
        'Export my data',
        'Health data',
        'Recovery check-ins',
        'History of my consents',
        'What other members see',
        'Delete my account',
      ]);
      await expect(principal.getByRole('heading', { level: 3, name: sante.textes.en.titre })).toBeVisible();
      await expect(principal.getByText(sante.textes.en.texte, { exact: true })).toBeVisible();
      await expect(principal.getByText('No consent.', { exact: true })).toBeVisible();
      await expect(principal.getByText('No specific consent yet.', { exact: true })).toBeVisible();
      await expect(
        principal.getByText('No health data: not your heart rate, your recovery check-ins or your alerts.', {
          exact: true,
        }),
      ).toBeVisible();
      // Le téléchargement passe par la même route dans les deux langues ; la politique s'ouvre en anglais.
      const telecharger = principal.getByRole('link', { name: 'Download my data (JSON)', exact: true });
      await expect(telecharger).toHaveAttribute('href', '/mon-espace/export');
      await expect(telecharger).toHaveAttribute('download', '');
      const politique = principal.getByRole('link', { name: 'Read the privacy policy', exact: true });
      await expect(politique).toHaveAttribute('href', '/en/legal/confidentialite');
      await expect(politique).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(page);

      // 3. La case est obligatoire ; puis l'accord est enregistré, rappelé avec sa date en anglais.
      const donner = page.getByRole('button', { name: 'Give my consent', exact: true });
      await donner.click();
      await expect(
        page.getByRole('alert').filter({ hasText: 'Tick the box to give your consent. Without it, nothing is kept.' }),
      ).toBeVisible();
      await page.getByLabel(/^I agree that RUNAX keeps the heart rate of my imported runs/).check();
      await donner.click();
      await expect(
        page.getByRole('status').filter({
          hasText: 'Consent recorded. The heart rate of your next imports will be kept, visible only to you.',
        }),
      ).toBeVisible();
      await expect(
        principal.getByText(
          /^Consent given on [A-Z][a-z]+ \d{1,2}, \d{4} at \d{1,2}:\d{2} [ap]\.m\. \(Montréal time\)\.$/,
        ),
      ).toBeVisible();
      await expect(principal.getByText(/No run has heart rate data yet\.$/)).toBeVisible();
      await expect(donner).toHaveCount(0);
      const historique = principal.getByRole('table', {
        name: 'Consents given, with the version of the text read (dates in Montréal time)',
      });
      // Sur un écran étroit, le tableau défile : sa zone se rejoint au clavier (contrôle d'accessibilité sur mobile).
      await expect(
        principal.getByRole('region', {
          name: 'Consents given, with the version of the text read (dates in Montréal time)',
        }),
      ).toHaveAttribute('tabindex', '0');
      await expect(historique.getByRole('columnheader')).toHaveText([
        'Consent',
        'Version',
        'Given on',
        'End of consent',
      ]);
      await expect(historique.getByRole('row').nth(1).getByRole('cell')).toHaveText([
        sante.textes.en.titre,
        sante.version,
        dateHeure,
        'Active',
      ]);
      await verifierAccessibilite(page);

      // 4. L'export garde la langue du texte lu, avec son titre et son texte en anglais.
      const reponse = await page.request.get('/mon-espace/export');
      expect(reponse.status()).toBe(200);
      const exporte = (await reponse.json()) as { consentements: Record<string, unknown>[] };
      expect(exporte.consentements).toEqual([
        {
          type: 'sante',
          titre: sante.textes.en.titre,
          version: sante.version,
          langue: 'en',
          accordeLe: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
          retireLe: null,
          causeFin: null,
          texteLu: sante.textes.en.texte,
        },
      ]);

      // 5. La page française nomme le même accord en français : un accord vaut quelle que soit sa langue.
      await page.goto('/mon-espace/confidentialite');
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Confidentialité et données');
      await expect(
        page.getByText(/^Accord donné le \d{1,2}(?:er)? [a-zéû]+ \d{4} à \d{2}\sh\s\d{2} \(heure de Montréal\)\.$/),
      ).toBeVisible();
      await expect(
        page
          .getByRole('table', { name: 'Accords donnés, avec la version du texte lu (dates à l’heure de Montréal)' })
          .getByRole('row')
          .nth(1)
          .getByRole('cell'),
      ).toHaveText([
        sante.textes.fr.titre,
        sante.version,
        /^\d{1,2}(?:er)? [a-zéû]+ \d{4} à \d{2}\sh\s\d{2}$/,
        'En cours',
      ]);

      // 6. Retrait en anglais : la date du retrait, en anglais, remplace « Active » ; la case revient.
      await page.goto('/en/mon-espace/confidentialite');
      await page.getByRole('button', { name: 'Withdraw my consent', exact: true }).click();
      await expect(
        page
          .getByRole('status')
          .filter({ hasText: 'Consent withdrawn. The stored heart rate values have been erased.' }),
      ).toBeVisible();
      await expect(principal.getByText('No consent.', { exact: true })).toBeVisible();
      await expect(donner).toBeVisible();
      await expect(historique.getByRole('row').nth(1).getByRole('cell')).toHaveText([
        sante.textes.en.titre,
        sante.version,
        dateHeure,
        new RegExp(`^Withdrawn on ${dateHeure.source.slice(1)}`),
      ]);
      await verifierAccessibilite(page);
      const apresRetrait = (await (await page.request.get('/mon-espace/export')).json()) as {
        consentements: Record<string, unknown>[];
      };
      expect(apresRetrait.consentements).toEqual([
        expect.objectContaining({
          type: 'sante',
          retireLe: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
          causeFin: 'retrait',
        }),
      ]);

      // 7. Suppression : le mot français est refusé, en anglais ; DELETE supprime le compte et ramène à l'accueil
      //    anglais.
      const confirmation = page.getByLabel(/^Type DELETE to confirm/);
      const supprimer = page.getByRole('button', { name: 'Delete my account', exact: true });
      await confirmation.fill('SUPPRIMER');
      await supprimer.click();
      await expect(page.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(page.getByText('Type DELETE to confirm the deletion.', { exact: true })).toBeVisible();
      await expect(confirmation).toHaveAttribute('aria-invalid', 'true');
      await verifierAccessibilite(page);
      await confirmation.fill('DELETE');
      await supprimer.click();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');

      // 8. Le compte n'existe plus : la connexion anglaise est refusée.
      await page.goto('/en/compte/connexion');
      await page.getByLabel('Email').fill(`${pseudo}@example.test`);
      await page.getByLabel('Password').fill(motDePasse);
      await page.getByRole('main').getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page.getByText('Incorrect email or password.')).toBeVisible();
      await expect(page).toHaveURL(/\/en\/compte\/connexion/);
    } finally {
      await page.context().close();
    }
  });

  test('import en anglais, sans session : choix exprès, résumé et zones écrits à l’anglaise, liens vers les comptes anglais', async ({
    page,
  }) => {
    await page.goto('/en/outils/import');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Import a run · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Import a run');
    // Hors indexation dans les deux langues (lib/seo.ts) : la page le dit elle-même, au-delà du réglage de l'aperçu.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/outils\/import$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute(
      'href',
      /:\d+\/outils\/import$/,
    );
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/outils"]')).toHaveText(
      'Tools',
    );

    // 1. Aucun choix : le fichier ne peut pas encore être choisi.
    const sans = page.getByLabel('Do not use the positions', { exact: true });
    const avec = page.getByLabel('Use the positions, in this browser only', { exact: true });
    const fichier = page.getByLabel('Choose a GPX, TCX or FIT file');
    await expect(sans).toBeEnabled();
    await expect(fichier).toBeDisabled();
    await expect(page.getByText(/^First choose, above, whether the file positions can be used\./)).toBeVisible();
    await verifierAccessibilite(page);

    // 2. Un fichier illisible : message en anglais.
    await avec.check();
    await expect(
      page.getByRole('status').filter({ hasText: 'File positions will be used, in this browser only.' }),
    ).toBeVisible();
    await fichier.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('aucune trace') });
    // Next.js annonce aussi les changements de page par un « alert » : le message se cherche par son texte.
    await expect(page.getByRole('alert').filter({ hasText: 'This file could not be read.' })).toHaveText(
      /^This file could not be read\. Check that it is an unencrypted GPX, TCX or FIT export/,
    );

    // 3. Résumé : nombres à l'anglaise, temps par kilomètre, tracé sans fond de carte, début et fin masqués (200 m).
    await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
    await expect(page.getByRole('heading', { name: 'Summary of trace-fictive.gpx' })).toBeVisible();
    const grille = page.locator('.resume-grille');
    await expect(grille.locator('span')).toHaveText([
      'Distance',
      'Duration',
      'Average pace /km',
      'Elevation gain',
      'Elevation loss',
      'Average heart rate',
      'Maximum heart rate',
      'Average cadence, if the file gives it',
    ]);
    await expect(grille.locator('strong').first()).toHaveText(/^1\.1\d km$/);
    await expect(grille.locator('strong').nth(5)).toHaveText('150 bpm');
    const tableau = page.getByRole('table', { name: 'Time and pace per kilometre' });
    await expect(tableau.locator('th')).toHaveText(['Kilometre', 'Time', 'Pace']);
    await expect(page.getByRole('img', { name: /^Route of the run, without a map background\./ })).toBeVisible();
    await expect(page.getByText('4 points out of 11 hidden (start and end of the track).')).toBeVisible();
    await expect(
      page.getByRole('img', {
        name: /^Elevation profile over 1\.1\d km, between 30 and 40 m, elevation gain \d+ m\.$/,
      }),
    ).toBeVisible();

    // 4. Zones de confidentialité : réglages résumés, zone de 800 m autour du départ, puis retirée.
    const zones = page.locator('details.zones-gps');
    await zones.locator('summary').click();
    await expect(zones.locator('summary')).toHaveText('Privacy zones: start and end hidden over 200 m, no zones');
    const masque = page.getByLabel('Hide the start and end of each route');
    await expect(masque).toHaveValue('200');
    await expect(masque.locator('option')).toHaveText(['Hide nothing', 'Over 200 m', 'Over 500 m', 'Over 1 km']);
    await page.getByLabel('Zone radius').selectOption('800');
    // Zone ajoutée un soir : 20 h 30 à Montréal, déjà le 22 décembre en UTC. La page donne le jour de Montréal.
    await page.clock.setFixedTime('2026-12-22T01:30:00.000Z');
    await page.getByRole('button', { name: 'Around the start' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Zone added around the start of this file, radius 800 m.' }),
    ).toBeVisible();
    await expect(page.getByText('Zone 1: radius 800 m, added on December 21, 2026.', { exact: true })).toBeVisible();
    await expect(page.getByText(/points out of 11 hidden \(start and end of the track, privacy zones\)/)).toBeVisible();
    await expect(zones.locator('summary')).toHaveText('Privacy zones: start and end hidden over 200 m, 1 zone');
    await page.getByRole('button', { name: 'Remove zone 1' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Zone 1 removed.' })).toBeVisible();
    await expect(page.getByText('No zones yet.')).toBeVisible();

    // 5. Sans session : les liens mènent aux pages des comptes, traduites ; la connexion ramène à l'import.
    await expect(page.getByRole('heading', { name: 'Keep this run in my log' })).toBeVisible();
    const invitation = page.locator('.callout').filter({ hasText: 'To keep this summary in a personal log' });
    await expect(invitation.getByRole('link', { name: 'create an account' })).toHaveAttribute(
      'href',
      '/en/compte/inscription',
    );
    const connexion = invitation.getByRole('link', { name: 'sign in' });
    await expect(connexion).toHaveAttribute('href', '/en/compte/connexion?suite=/outils/import');
    await expect(connexion).not.toHaveAttribute('hreflang');
    await verifierAccessibilite(page);

    // 6. Effacer les réglages : le choix est redemandé, en anglais.
    await zones.getByRole('button', { name: 'Clear my GPS settings from this browser' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'GPS settings cleared from this browser.' })).toBeVisible();
    await expect(avec).not.toBeChecked();
    await expect(fichier).toBeDisabled();
    await expect(page.getByText('Choose whether the file positions can be used to see the summary.')).toBeVisible();
  });

  test('import en anglais, membre connecté : formulaire et erreurs en anglais, fréquence cardiaque avec l’accord, sortie ouverte en anglais dans Mon espace', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    try {
      const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
      await inscrireEnAnglais(page, pseudo);
      const fichier = page.getByLabel('Choose a GPX, TCX or FIT file');

      // 1. Sans les positions ni l'accord « santé » : distance à saisir, fréquence non gardée, lien vers la page
      //    Confidentialité en anglais.
      await page.goto('/en/outils/import');
      await page.getByLabel('Do not use the positions', { exact: true }).check();
      await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
      await expect(page.getByRole('heading', { name: 'Summary of trace-fictive.gpx' })).toBeVisible();
      await expect(
        page.getByText(/^Positions not used: this file does not give the distance without them\./),
      ).toBeVisible();
      await expect(
        page.getByText(/^Only the date, the start time, the figures and the title are saved\./),
      ).toBeVisible();
      await expect(
        page.getByText('Before saving, fill in the distance and duration that the file does not give.'),
      ).toBeVisible();
      const nonGardee = page.locator('.callout').filter({ hasText: 'Heart rate is not kept: it is health data.' });
      const confidentialite = nonGardee.getByRole('link', { name: 'Privacy and data', exact: true });
      await expect(confidentialite).toHaveAttribute('href', '/en/mon-espace/confidentialite#sante-titre');
      await expect(confidentialite).not.toHaveAttribute('hreflang');
      await expect(confidentialite.locator('.visually-hidden')).toHaveCount(0);

      // 2. Formulaire en anglais : libellés, types de sortie, valeurs tirées du fichier.
      await expect(page.getByLabel('Run date')).toHaveValue('2026-12-10');
      const type = page.getByLabel('Run type');
      await expect(type).toHaveValue('autre');
      await expect(type.locator('option')).toHaveText([
        'Easy run',
        'Long run',
        'Intervals',
        'Tempo run',
        'Hills',
        'Race',
        'Other',
      ]);
      await expect(page.getByLabel('Title (optional)')).toHaveValue('trace-fictive');
      await expect(page.getByText('Leave blank for an automatic title. 80 characters maximum.')).toBeVisible();
      await expect(page.getByLabel('Distance (km)')).toHaveValue('');
      await expect(page.getByLabel('Duration', { exact: true })).toHaveValue('5:00');
      await expect(page.getByLabel('Elevation gain in metres (optional)')).toHaveValue(/^\d+$/);
      await verifierAccessibilite(page);

      // 3. Le serveur répond dans la langue de la page : message du formulaire et erreur du champ.
      await page.getByLabel('Title (optional)').fill('');
      await page.getByRole('button', { name: 'Save to my log' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(page.getByText('Enter a distance between 0.1 and 300 km, for example 10.2.')).toBeVisible();
      await expect(page).toHaveURL(/\/en\/outils\/import$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await verifierAccessibilite(page);

      // 4. Enregistrée : la sortie s'ouvre sur sa page anglaise de Mon espace, avec son titre automatique en anglais ;
      //    la fréquence cardiaque n'est pas gardée.
      await page.getByLabel('Distance (km)').fill('1.1');
      await page.getByRole('button', { name: 'Save to my log' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Other, December 10, 2026');
      await expect(page.getByText('Source: imported watch file.')).toBeVisible();
      await expect(page.getByText('150 bpm')).toHaveCount(0);
      await expect(page.getByText(/^Heart rate is health data/)).toHaveCount(0);

      // 5. Accord « santé » donné sur la page française de Mon espace : un accord vaut quelle que soit la langue du
      //    texte lu (l'accord en anglais : parcours « Mon espace en anglais, troisième partie »).
      await page.goto('/mon-espace/confidentialite');
      await page.getByLabel(/J’accepte que RUNAX garde la fréquence cardiaque/).check();
      await page.getByRole('button', { name: 'Donner mon accord' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Accord enregistré' })).toBeVisible();
      // Avec PostgreSQL, l'accord est daté d'un soir : 20 h 30 à Montréal, déjà le 10 décembre en UTC.
      let accordDu = /under your consent of [A-Z][a-z]+ \d{1,2}, \d{4}\./;
      if (enPostgres()) {
        const client = new pg.Client({
          connectionString: process.env.RUNAX_DATABASE_URL,
          application_name: 'runax-e2e',
        });
        try {
          await client.connect();
          const modifie = await client.query(
            `UPDATE consentements AS c SET accorde_le = '2026-12-10T01:30:00Z'
               FROM usagers AS u WHERE u.id = c.usager_id AND u.pseudo_normalise = $1`,
            [pseudo],
          );
          expect(modifie.rowCount).toBe(1);
        } finally {
          await client.end().catch(() => undefined);
        }
        accordDu = /under your consent of December 9, 2026\./;
      }

      // 6. De retour sur l'import anglais : le choix est gardé ; la même sortie est refusée comme un doublon, en anglais.
      await page.goto('/en/outils/import');
      await expect(page.getByLabel('Do not use the positions', { exact: true })).toBeChecked();
      await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif() });
      await page.getByLabel('Distance (km)').fill('1.1');
      await page.getByRole('button', { name: 'Save to my log' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'This run is already in your log.' })).toBeVisible();
      await expect(page).toHaveURL(/\/en\/outils\/import$/);

      // Une autre sortie, deux jours plus tard : l'accord est rappelé avec sa date en anglais.
      await fichier.setInputFiles({ ...FICHIER_GPX, buffer: gpxFictif(12) });
      await expect(page.getByLabel('Run date')).toHaveValue('2026-12-12');
      await expect(page.getByText(/^Heart rate will be kept with the run, visible only to you,/)).toHaveText(accordDu);
      const gerer = page.getByRole('link', { name: 'Manage my consent', exact: true });
      await expect(gerer).toHaveAttribute('href', '/en/mon-espace/confidentialite#sante-titre');
      await expect(gerer).not.toHaveAttribute('hreflang');
      await page.getByLabel('Distance (km)').fill('1.1');
      await page.getByRole('button', { name: 'Save to my log' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('trace-fictive');
      // 7. Fréquence cardiaque gardée : libellés en anglais ; le lien mène à la page Confidentialité en anglais.
      const resume = page.locator('.resume-grille li');
      await expect(resume.filter({ hasText: 'Average heart rate' }).locator('strong')).toHaveText('150 bpm');
      await expect(resume.filter({ hasText: 'Maximum heart rate' }).locator('strong')).toHaveText('160 bpm');
      const note = page.getByText(/^Heart rate is health data: only you can see it, even if the run is shared\./);
      await expect(note).toBeVisible();
      const retirer = note.getByRole('link', { name: 'Privacy and data', exact: true });
      await expect(retirer).toHaveAttribute('href', '/en/mon-espace/confidentialite#sante-titre');
      await expect(retirer).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(page);
    } finally {
      await page.context().close();
    }
  });

  test('générateur de plan en anglais, sans session : étapes, objectifs, jours, refus de la vérification et plan d’exemple en anglais', async ({
    page,
  }) => {
    await page.goto('/en/entrainement/plans');
    await refuserTemoins(page, 'Reject all');
    await expect(page).toHaveTitle('Create a training plan (sample) · RUNAX');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create a plan (sample)');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/entrainement\/plans$/);
    await expect(page.locator('link[rel="alternate"][hreflang="fr-CA"]')).toHaveAttribute(
      'href',
      /:\d+\/entrainement\/plans$/,
    );
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a[href="/en/entrainement"]')).toHaveText(
      'Train',
    );

    // 1. Objectif : disciplines, objectifs nommés à l'anglaise, niveaux.
    const etapes = page.getByRole('list', { name: 'Plan steps' });
    await expect(etapes.locator('li')).toHaveText(['1. Goal', '2. Availability', '3. Plan']);
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('1. Goal');
    const objectif = page.getByLabel(/^Goal/);
    await expect(objectif.locator('option')).toHaveText(['5 km', '10 km', 'Half marathon', 'Marathon']);
    await page.getByLabel('Track', { exact: true }).check();
    await expect(objectif.locator('option')).toHaveText([
      '800 m',
      '1,500 m',
      '3,000 m',
      '3,000 m steeplechase',
      '5,000 m',
      '10,000 m',
    ]);
    await page.getByLabel('Road', { exact: true }).check();
    await objectif.selectOption('10km');
    const niveaux = page.getByRole('radiogroup', { name: 'Level' });
    await expect(niveaux.locator('label')).toHaveText(['Beginner', 'Intermediate', 'Advanced']);
    await expect(niveaux.getByLabel('Intermediate')).toBeChecked();
    await verifierAccessibilite(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    // 2. Disponibilités : bornes tirées du code, jours en anglais ; un seul jour est refusé, en anglais.
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('2. Availability');
    await expect(
      page.getByLabel(`Plan length (weeks, from ${LIMITES_PLAN.semainesMin} to ${LIMITES_PLAN.semainesMax})`),
    ).toHaveValue('8');
    const jours = page.getByRole('group', {
      name: `Available days (${LIMITES_PLAN.joursMin} to ${LIMITES_PLAN.joursMax})`,
    });
    await expect(jours.locator('label')).toHaveText([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
    await expect(page.getByLabel('Long run day').locator('option')).toHaveText([
      'Tuesday',
      'Thursday',
      'Saturday',
      'Sunday',
    ]);
    await expect(page.getByLabel('Target duration for the first week (minutes)')).toHaveValue('60');
    for (const jour of ['Tuesday', 'Thursday', 'Saturday']) await jours.getByLabel(jour).uncheck();
    await page.getByRole('button', { name: 'Generate the sample plan' }).click();
    // Next.js annonce aussi les changements de page par un « alert » : le message se cherche par son texte.
    await expect(page.getByRole('alert').filter({ hasText: 'Choose between 2 and 6 days per week.' })).toBeVisible();
    await verifierAccessibilite(page);
    for (const jour of ['Tuesday', 'Thursday', 'Saturday']) await jours.getByLabel(jour).check();
    await page.getByRole('button', { name: 'Generate the sample plan' }).click();

    // 3. Plan d'exemple : mention, semaines, phases et séances en anglais.
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('3. Plan');
    await expect(page.getByText('Sample: to be approved by a coach before use')).toBeVisible();
    const semaines = page.locator('article.plan-semaine');
    await expect(semaines).toHaveCount(8);
    await expect(semaines.first().getByRole('heading')).toHaveText('Week 1');
    await expect(semaines.first()).toContainText(/Phase: base · total volume \d+ min/);
    await expect(semaines.first().locator('li strong')).toHaveText([
      'Tuesday: Threshold',
      'Thursday: Easy run',
      'Saturday: Easy run',
      'Sunday: Long run',
    ]);
    await expect(semaines.first().locator('li').last()).toContainText(
      /· \d+ min\s*Endurance at an easy pace\. No speed goal: the aim is to keep going for the whole duration\./,
    );
    await expect(semaines.nth(3).getByRole('heading')).toHaveText('Week 4 · lighter');
    await expect(semaines.last()).toContainText('Phase: taper');
    await expect(page.getByRole('main')).not.toContainText(/Semaine|Exemple|Footing|Sortie longue|Mardi|Dimanche/);

    // 4. Sans session : la connexion, traduite, ramène au générateur.
    const invitation = page.getByRole('main').locator('p').filter({ hasText: 'to keep this plan in My space.' });
    await expect(invitation).toHaveText('Sign in to keep this plan in My space.');
    const connexion = invitation.getByRole('link', { name: 'Sign in' });
    await expect(connexion).toHaveAttribute('href', '/en/compte/connexion?suite=/entrainement/plans');
    await expect(connexion).not.toHaveAttribute('hreflang');
    await verifierAccessibilite(page);

    // 5. Retour aux paramètres, puis au début.
    await page.getByRole('button', { name: 'Change the settings' }).click();
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('2. Availability');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('1. Goal');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Generate the sample plan' }).click();
    await page.getByRole('button', { name: 'Start over' }).click();
    await expect(etapes.locator('li[aria-current="step"]')).toHaveText('1. Goal');
  });

  test('générateur de plan en anglais, membre connecté : messages du serveur en anglais, plan enregistré montré dans la langue de la page', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(150_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const enregistrer = page.getByRole('button', { name: 'Save to My space' });
    /** Revient aux paramètres et régénère le plan : le formulaire d'enregistrement repart de zéro. */
    const regenerer = async () => {
      await page.getByRole('button', { name: 'Change the settings' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
    };
    try {
      await inscrireEnAnglais(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await page.goto('/en/entrainement/plans');
      await page.getByLabel(/^Goal/).selectOption('semi');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();

      // 1. Paramètres modifiés dans la page : le serveur les vérifie et répond dans la langue de la page.
      await page.locator('input[type="hidden"][name="semaines"]').evaluate((champ: HTMLInputElement) => {
        champ.value = '30';
      });
      await enregistrer.click();
      await expect(page.getByRole('alert').filter({ hasText: 'The plan lasts between 4 and 24 weeks.' })).toBeVisible();

      // 2. Enregistré : confirmation en anglais ; le lien mène à « Mes plans » en anglais.
      await regenerer();
      await enregistrer.click();
      const confirmation = page.getByRole('status').filter({ hasText: 'Plan saved to My space.' });
      await expect(confirmation).toBeVisible();
      await expect(enregistrer).toBeDisabled();
      const voir = confirmation.getByRole('link', { name: 'View my plans', exact: true });
      await expect(voir).toHaveAttribute('href', '/en/mon-espace/plans');
      await expect(voir).not.toHaveAttribute('hreflang');
      await verifierAccessibilite(page);

      // 3. Limite de plans par compte : le refus est en anglais.
      for (let i = 1; i < LIMITE_PLANS_PAR_COMPTE; i++) {
        await regenerer();
        await enregistrer.click();
        await expect(page.getByRole('status').filter({ hasText: 'Plan saved to My space.' })).toBeVisible();
      }
      await regenerer();
      await enregistrer.click();
      await expect(
        page.getByRole('alert').filter({
          hasText: `You already have ${LIMITE_PLANS_PAR_COMPTE} saved plans. Delete one to add another.`,
        }),
      ).toBeVisible();

      // 4. « Mes plans » montre le plan dans la langue de la page, titre et séances compris : en anglais, avec la
      //    limite atteinte dite à la place de la copie, puis en français.
      await page.goto('/en/mon-espace/plans');
      await expect(
        page.getByText(`Saved plans: ${LIMITE_PLANS_PAR_COMPTE} of ${LIMITE_PLANS_PAR_COMPTE}.`, { exact: true }),
      ).toBeVisible();
      await page.getByRole('link', { name: 'Half marathon · 8 weeks · 4 days per week', exact: true }).first().click();
      await expect(page.getByText('Sample: to be approved by a coach before use').first()).toBeVisible();
      await expect(page.locator('article.plan-semaine').first().locator('li strong')).toHaveText([
        'Tuesday: Threshold',
        'Thursday: Easy run',
        'Saturday: Easy run',
        'Sunday: Long run',
      ]);
      await expect(
        page.getByText(`You have ${LIMITE_PLANS_PAR_COMPTE} saved plans. Delete one to duplicate this one.`),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Duplicate this plan' })).toHaveCount(0);
      await page.goto('/mon-espace/plans');
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await page
        .getByRole('link', { name: 'Semi-marathon · 8 semaines · 4 jours par semaine', exact: true })
        .first()
        .click();
      await expect(page.getByText('Exemple : à valider par un entraîneur avant usage').first()).toBeVisible();
      await expect(page.locator('article.plan-semaine').first().locator('li strong')).toHaveText([
        'Mardi : Seuil',
        'Jeudi : Footing facile',
        'Samedi : Footing facile',
        'Dimanche : Sortie longue',
      ]);

      // 5. Session fermée entre la génération et l'enregistrement : l'invitation à se connecter est en anglais.
      await page.goto('/en/entrainement/plans');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
      await page.context().clearCookies();
      await enregistrer.click();
      await expect(page.getByRole('alert').filter({ hasText: 'Sign in to save a plan to My space.' })).toBeVisible();
    } finally {
      await page.context().close();
    }
  });

  test('Mes plans en anglais : liste, plan enregistré, modification, copie, calendrier et suppression', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(180_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const principal = page.getByRole('main');
    const filDAriane = page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a');
    const titre = '10 km · 8 weeks · 4 days per week';
    const titreModifie = '10 km · 12 weeks · 4 days per week';
    const mention = 'Sample: to be approved by a coach before use';
    /** Supprime le plan affiché, depuis sa page. */
    const supprimer = async () => {
      await principal.locator('summary', { hasText: 'Delete this plan' }).click();
      await expect(principal.getByText('This plan is erased from My space. This cannot be undone.')).toBeVisible();
      await principal.getByRole('button', { name: 'Permanently delete this plan' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/plans$/);
    };
    try {
      // 1. Sans session, la page demandée renvoie à la connexion anglaise.
      await page.goto('/en/mon-espace/plans');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fplans$/);
      await inscrireEnAnglais(page, `test-langue-${randomBytes(3).toString('hex')}`);

      // 2. Depuis le tableau de bord : la liste vide, en anglais, hors indexation.
      await principal.getByRole('link', { name: 'My saved plans', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/plans$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('My saved plans · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('My saved plans');
      await expect(filDAriane).toHaveText(['Home', 'My space']);
      await expect(principal.getByText('No saved plan yet.', { exact: true })).toBeVisible();
      await expect(principal.getByText(`Saved plans: 0 of ${LIMITE_PLANS_PAR_COMPTE}.`, { exact: true })).toBeVisible();
      await verifierAccessibilite(page);

      // 3. Un plan d'exemple, enregistré depuis le générateur anglais, est nommé en anglais dans la liste.
      await principal.getByRole('link', { name: 'Create a sample plan', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/entrainement\/plans$/);
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
      await page.getByRole('button', { name: 'Save to My space' }).click();
      const confirmation = page.getByRole('status').filter({ hasText: 'Plan saved to My space.' });
      await confirmation.getByRole('link', { name: 'View my plans', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/plans$/);
      await expect(
        principal.getByText(/^Saved on [A-Z][a-z]{2}\.? \d{1,2}, \d{4} · sample, not approved by a coach$/),
      ).toBeVisible();
      await expect(principal.getByText(`Saved plans: 1 of ${LIMITE_PLANS_PAR_COMPTE}.`, { exact: true })).toBeVisible();
      await verifierAccessibilite(page);

      // 4. Le plan ouvert : titre, mention d'exemple et séances en anglais ; rien n'y est marqué comme français.
      await principal.getByRole('link', { name: titre, exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/plans\/[0-9a-f-]{36}$/);
      const adresse = new URL(page.url()).pathname;
      await expect(page).toHaveTitle('Saved plan · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(filDAriane).toHaveText(['Home', 'My space', 'My plans']);
      await expect(principal.getByText('Saved sample plan. It must be approved by a coach before use.')).toBeVisible();
      await expect(principal.getByText(mention, { exact: true })).toBeVisible();
      await expect(principal.locator('article.plan-semaine')).toHaveCount(8);
      await expect(principal.locator('article.plan-semaine').first().locator('li strong')).toHaveText([
        'Tuesday: Threshold',
        'Thursday: Easy run',
        'Saturday: Easy run',
        'Sunday: Long run',
      ]);
      await expect(principal.locator('[lang]')).toHaveCount(0);
      await expect(principal.getByText(/^This plan is shown as it was saved/)).toHaveCount(0);
      await verifierAccessibilite(page);

      // 5. Modification : le refus du serveur est en anglais ; la durée passe à 12 semaines et le titre suit.
      await principal.getByRole('link', { name: 'Edit the settings', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${adresse}/modifier$`));
      await expect(page).toHaveTitle('Edit the plan · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit the plan');
      await expect(filDAriane).toHaveText(['Home', 'My space', 'My plans', 'Saved plan']);
      await verifierAccessibilite(page);
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByLabel(/^Plan length/).fill('12');
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
      await page.locator('input[type="hidden"][name="semaines"]').evaluate((champ: HTMLInputElement) => {
        champ.value = '30';
      });
      // La personne confirme elle-même le remplacement du plan : sans la case, le navigateur ne l'envoie pas.
      const accordDuMembre = page.getByRole('checkbox', { name: /^I confirm this change to the plan\./ });
      await expect(accordDuMembre).toHaveAttribute('required', '');
      await accordDuMembre.check();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'The plan lasts between 4 and 24 weeks.' })).toBeVisible();
      await page.getByRole('button', { name: 'Change the settings' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
      await accordDuMembre.check();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page).toHaveURL(new RegExp(`${adresse}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titreModifie);
      await expect(principal.locator('article.plan-semaine')).toHaveCount(12);

      // 6. La copie s'ouvre en anglais, avec sa mention ; la page française garde la mention française.
      await principal.getByRole('button', { name: 'Duplicate this plan' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${titreModifie} (copy)`);
      await expect(page).toHaveURL(/\/en\/mon-espace\/plans\/[0-9a-f-]{36}$/);
      const adresseCopie = new URL(page.url()).pathname;
      expect(adresseCopie).not.toBe(adresse);
      await page.goto(adresseCopie.replace(/^\/en/, ''));
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        '10 km · 12 semaines · 4 jours par semaine (copie)',
      );

      // 7. Le calendrier : dates et séances en anglais ; une date qui n'existe pas est refusée en anglais.
      await page.goto(adresseCopie);
      await principal.getByRole('link', { name: 'Place in a calendar', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${adresseCopie}/calendrier$`));
      await expect(page).toHaveTitle('Plan calendar · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plan calendar');
      await expect(principal.getByText(`${titreModifie} (copy)`, { exact: true })).toBeVisible();
      await expect(principal.getByText(mention, { exact: true })).toBeVisible();
      await page.getByLabel('Monday of the first week').fill('2027-01-04');
      await page.getByRole('button', { name: 'Show the calendar' }).click();
      await expect(page).toHaveURL(new RegExp(`${adresseCopie}/calendrier\\?debut=2027-01-04$`));
      await expect(principal.getByText('Week 1 starts on Monday, January 4.', { exact: true })).toBeVisible();
      const semaines = principal.locator('article.plan-semaine');
      await expect(semaines).toHaveCount(12);
      await expect(semaines.first().getByRole('heading', { level: 2 })).toHaveText('Week 1');
      await expect(semaines.nth(3).getByRole('heading', { level: 2 })).toHaveText('Week 4 · lighter');
      await expect(semaines.first().getByText('From Monday, January 4 to Sunday, January 10.')).toBeVisible();
      await expect(semaines.first().getByRole('listitem')).toHaveText([
        /^Tuesday, January 5: Threshold · \d+ min · Upcoming$/,
        /^Thursday, January 7: Easy run · \d+ min · Upcoming$/,
        /^Saturday, January 9: Easy run · \d+ min · Upcoming$/,
        /^Sunday, January 10: Long run · \d+ min · Upcoming$/,
      ]);
      await verifierAccessibilite(page);
      await page.goto(`${adresseCopie}/calendrier?debut=2027-02-30`);
      await expect(page.getByRole('alert').filter({ hasText: 'Invalid date: enter a full date.' })).toBeVisible();
      await verifierAccessibilite(page);

      // 8. Suppression de la copie, puis du plan : la liste redevient vide, et le plan répond 404 en anglais.
      await principal.getByRole('link', { name: 'Back to the plan', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${adresseCopie}$`));
      await supprimer();
      await principal.getByRole('link', { name: titreModifie, exact: true }).click();
      await supprimer();
      await expect(principal.getByText('No saved plan yet.', { exact: true })).toBeVisible();
      for (const disparue of [adresse, `${adresse}/calendrier`, `${adresse}/modifier`]) {
        expect((await page.goto(disparue))?.status(), disparue).toBe(404);
        await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
      }
    } finally {
      await page.context().close();
    }
  });

  test('Mes plans en anglais : un plan que le générateur ne redonne plus est montré tel quel, en français, et la page le dit', async ({
    browser,
  }, testInfo) => {
    test.skip(!enPostgres(), 'Parcours joué sur PostgreSQL seulement : il modifie le plan enregistré dans la base.');
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const principal = page.getByRole('main');
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const client = new pg.Client({ connectionString: process.env.RUNAX_DATABASE_URL, application_name: 'runax-e2e' });
    const note = 'This plan is shown as it was saved, in French: the plan generator has changed since then.';
    const titre = '10 km · 8 semaines · 4 jours par semaine';
    try {
      await inscrireEnAnglais(page, pseudo);
      await page.goto('/en/entrainement/plans');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Generate the sample plan' }).click();
      await page.getByRole('button', { name: 'Save to My space' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Plan saved to My space.' })).toBeVisible();

      // Un générateur d'avant : la première séance durait dix minutes de plus.
      await client.connect();
      const modifie = await client.query(
        `UPDATE plans_enregistres AS p
            SET plan = jsonb_set(p.plan::jsonb, '{semaines,0,seances,0,dureeMin}',
                                 to_jsonb((p.plan #>> '{semaines,0,seances,0,dureeMin}')::int + 10))::json
           FROM usagers AS u
          WHERE u.id = p.usager_id AND u.pseudo_normalise = $1`,
        [pseudo],
      );
      expect(modifie.rowCount).toBe(1);

      // La liste : le titre français, marqué comme français ; le reste de la page en anglais.
      await page.goto('/en/mon-espace/plans');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(principal.getByRole('link', { name: titre, exact: true }).locator('span')).toHaveAttribute(
        'lang',
        'fr-CA',
      );
      await verifierAccessibilite(page);

      // Le plan : la note l'explique, le bloc du plan est marqué comme français, la mention santé reste en anglais.
      await principal.getByRole('link', { name: titre, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(page.getByRole('heading', { level: 1 }).locator('span[lang="fr-CA"]')).toHaveText(titre);
      await expect(principal.getByRole('note').filter({ hasText: note })).toBeVisible();
      const plan = principal.locator('div.outil');
      await expect(plan).toHaveAttribute('lang', 'fr-CA');
      await expect(plan.getByText('Exemple : à valider par un entraîneur avant usage', { exact: true })).toBeVisible();
      await expect(plan.locator('article.plan-semaine').first().locator('li strong').first()).toHaveText(
        'Mardi : Seuil',
      );
      await expect(plan.getByRole('note')).toHaveAttribute('lang', 'en-CA');
      await expect(plan.getByRole('note').getByRole('link')).toHaveAttribute('href', '/en/legal/avertissement-sante');
      await verifierAccessibilite(page);

      // Le calendrier : dates et libellés en anglais, titres des séances en français, marqués comme tels.
      const identifiant = new URL(page.url()).pathname.split('/').pop() ?? '';
      await page.goto(`/en/mon-espace/plans/${identifiant}/calendrier?debut=2027-01-04`);
      await expect(principal.getByRole('note').filter({ hasText: note })).toBeVisible();
      const premiere = principal.locator('article.plan-semaine').first().getByRole('listitem').first();
      await expect(premiere).toHaveText(/^Tuesday, January 5: Seuil · \d+ min · Upcoming$/);
      await expect(premiere.locator('span[lang="fr-CA"]')).toHaveText('Seuil');
      await verifierAccessibilite(page);

      // La page française n'a rien à signaler : le plan y est dans sa langue.
      await page.goto(`/mon-espace/plans/${identifiant}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(principal.locator('[lang]')).toHaveCount(0);
      await expect(principal.getByText(/tel qu’il a été enregistré/)).toHaveCount(0);
    } finally {
      await client.end().catch(() => undefined);
      await page.context().close();
    }
  });

  test('Mon coaching en anglais, sans proposition : connexion demandée dans la langue, puis page vide en anglais', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const principal = page.getByRole('main');
    try {
      await page.goto('/en/mon-espace/coaching');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fcoaching$/);
      await inscrireEnAnglais(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await page.getByTestId('actions-jour').getByRole('link', { name: 'My coaching', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/coaching$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('My coaching · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('My coaching');
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await expect(principal.getByRole('heading', { level: 2 })).toHaveText([
        'My training plans',
        'Proposals',
        'My coach',
        'Published programs',
      ]);
      for (const texte of ['No pending proposal.', 'No coach assigned yet.', 'No published program yet.']) {
        await expect(principal.getByText(texte, { exact: true })).toBeVisible();
      }
      // La mention santé suit la langue ; sans rôle coach, aucun lien vers l'espace coach.
      await expect(principal.getByRole('note').getByRole('link')).toHaveAttribute(
        'href',
        '/en/legal/avertissement-sante',
      );
      await expect(principal.getByRole('link', { name: /coach area/ })).toHaveCount(0);
      await verifierAccessibilite(page);

      // L'avis après une décision vient d'une liste fixe : un code inconnu n'affiche rien.
      await page.goto('/en/mon-espace/coaching?avis=suivi-termine');
      await expect(
        page
          .getByRole('status')
          .filter({ hasText: 'Coaching ended. The published programs are no longer visible to you.' }),
      ).toBeVisible();
      await page.goto('/en/mon-espace/coaching?avis=texte-invente');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('My coaching');
      await expect(principal.getByRole('status')).toHaveCount(0);

      // Sans le rôle coach, l'espace coach n'existe pas : 404, dans la langue.
      for (const adresse of ['/en/mon-espace/coach', '/en/mon-espace/coach/athletes/abc']) {
        expect((await page.goto(adresse))?.status(), adresse).toBe(404);
        await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
      }
    } finally {
      await page.context().close();
    }
  });

  test('Mon coaching et espace coach en anglais : proposition, avertissement accepté, programme rédigé, corrigé et publié, fin du suivi et refus', async ({
    browser,
  }, testInfo) => {
    test.skip(
      !enPostgres(),
      'Parcours joué sur PostgreSQL seulement : l’équipe doit confirmer son adresse, et le second serveur ne traite pas ' +
        'la file des courriels ; avec PostgreSQL, la file est commune et le premier serveur l’envoie.',
    );
    testInfo.setTimeout(180_000);
    const suffixe = randomBytes(3).toString('hex');
    const pseudos = {
      equipe: `test-equipe-${suffixe}`,
      coach: `test-coach-${suffixe}`,
      athlete: `test-langue-${suffixe}`,
    };
    const courrielEquipe = `admin-langues-${testInfo.project.name}-r${testInfo.retry}@example.test`;
    const lu = TEXTES_CONSENTEMENT['avertissement-coaching'];
    const titre = `Programme de test ${suffixe}`;
    const contenu = `Texte de test ${suffixe}, sans valeur réelle : trois sorties faciles.`;
    const equipe = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const coach = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const athlete = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const principal = athlete.getByRole('main');
    const proposer = async () => {
      await equipe.goto('/administration/coachs');
      await equipe.getByLabel('Pseudo du coach').fill(pseudos.coach);
      await equipe.getByLabel('Pseudo de l’athlète').fill(pseudos.athlete);
      await equipe.getByRole('button', { name: 'Proposer l’affectation' }).click();
      await expect(equipe.getByRole('status').filter({ hasText: 'Proposition envoyée' })).toBeVisible();
    };
    try {
      // 1. L'équipe travaille en français : l'administration n'est pas traduite. L'athlète et le coach sont en anglais.
      await inscrire(equipe, pseudos.equipe, courrielEquipe);
      const message = await attendreCourriel(courrielEquipe, '/compte/verifier#jeton=');
      await equipe.goto(lienDe(message, '/compte/verifier'));
      await equipe.getByRole('button', { name: 'Confirmer mon adresse' }).click();
      await expect(equipe.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
      await inscrireEnAnglais(coach, pseudos.coach);
      await inscrireEnAnglais(athlete, pseudos.athlete);
      await equipe.goto('/administration/coachs');
      await equipe.getByLabel('Pseudo du compte').fill(pseudos.coach);
      await equipe.getByRole('button', { name: 'Accorder le rôle coach' }).click();
      await expect(
        equipe.getByRole('status').filter({ hasText: `Rôle coach accordé à ${pseudos.coach}` }),
      ).toBeVisible();
      await proposer();

      // 2. La proposition, en anglais, avec l'avertissement dans la même langue et version.
      await athlete.goto('/en/mon-espace/coaching');
      await expect(
        principal.getByRole('heading', { level: 3, name: `Proposed coach: ${pseudos.coach}`, exact: true }),
      ).toBeVisible();
      await expect(principal.getByText(/^Proposed on [A-Z][a-z]+ \d{1,2}, \d{4}$/)).toBeVisible();
      await expect(
        principal.getByText('Nothing is shared with this coach until you accept.', { exact: true }),
      ).toBeVisible();
      await expect(principal.getByRole('heading', { level: 4, name: lu.textes.en.titre, exact: true })).toBeVisible();
      await expect(principal.getByText(lu.textes.en.texte, { exact: true })).toBeVisible();
      await expect(principal.getByText(lu.textes.fr.titre)).toHaveCount(0);
      await verifierAccessibilite(athlete);

      // Avant l'accord, le coach voit le pseudo et l'attente, sans lien vers un suivi.
      await coach.goto('/en/mon-espace/coach');
      const suivie = coach.getByRole('article').filter({ hasText: pseudos.athlete });
      await expect(suivie.locator('.carte-sortie__meta')).toHaveText('Awaiting acceptance · 0 published programs');
      await expect(
        suivie.getByText('Waiting for the athlete to accept: you can write a program after that.', { exact: true }),
      ).toBeVisible();
      await expect(suivie.getByRole('link')).toHaveCount(0);

      // 3. Accepter sans la case est refusé, en anglais ; puis l'accord ouvre le suivi, et l'avis est en anglais.
      const caseLue = athlete.getByLabel('I have read this notice and I accept it.');
      const accepter = athlete.getByRole('button', { name: 'Accept', exact: true });
      await accepter.click();
      await expect(
        athlete
          .getByRole('alert')
          .filter({ hasText: 'Read the liability notice, then tick the box to accept the coaching.' }),
      ).toBeVisible();
      await expect(caseLue).toHaveAttribute('aria-invalid', 'true');
      await verifierAccessibilite(athlete);
      await caseLue.check();
      await accepter.click();
      await expect(athlete).toHaveURL(/\/en\/mon-espace\/coaching\?avis=proposition-acceptee$/);
      await expect(
        athlete.getByRole('status').filter({ hasText: 'Coaching accepted. Your coach can now write for you.' }),
      ).toBeVisible();
      await expect(principal.getByText('Active coaching', { exact: true })).toBeVisible();
      await expect(principal.getByRole('heading', { level: 3, name: pseudos.coach, exact: true })).toBeVisible();
      await verifierAccessibilite(athlete);

      // 4. L'accord est gardé avec la langue du texte lu : historique en anglais, texte anglais dans l'export.
      await athlete.goto('/en/mon-espace/confidentialite');
      const historique = athlete.getByRole('table', {
        name: 'Consents given, with the version of the text read (dates in Montréal time)',
      });
      await expect(historique.getByRole('row').nth(1).getByRole('cell')).toHaveText([
        lu.textes.en.titre,
        lu.version,
        /^[A-Z][a-z]+ \d{1,2}, \d{4} at \d{1,2}:\d{2} [ap]\.m\.$/,
        'Active',
      ]);
      const exporte = (await (await athlete.request.get('/mon-espace/export')).json()) as {
        consentements: Record<string, unknown>[];
      };
      expect(exporte.consentements).toEqual([
        expect.objectContaining({
          type: 'avertissement-coaching',
          titre: lu.textes.en.titre,
          version: lu.version,
          langue: 'en',
          texteLu: lu.textes.en.texte,
          retireLe: null,
        }),
      ]);

      // 5. Le coach a les deux rôles : « My coaching » mène à l'espace coach, en anglais, puis au suivi de l'athlète.
      const pageCoach = coach.getByRole('main');
      await coach.goto('/en/mon-espace/coaching');
      await expect(coach.getByText('You also have the coach role:')).toBeVisible();
      await verifierAccessibilite(coach);
      await pageCoach.getByRole('link', { name: 'open the coach area', exact: true }).click();
      await expect(coach).toHaveURL(/\/en\/mon-espace\/coach$/);
      await expect(coach.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(coach).toHaveTitle('Coach area · RUNAX');
      await expect(coach.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(coach.getByRole('heading', { level: 1 })).toHaveText('My athletes');
      await expect(coach.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await expect(suivie.locator('.carte-sortie__meta')).toHaveText('Active · 0 published programs');
      await verifierAccessibilite(coach);
      await suivie.getByRole('link', { name: 'Open the coaching page', exact: true }).click();
      await expect(coach).toHaveURL(/\/en\/mon-espace\/coach\/athletes\/[0-9a-f-]{36}$/);
      const adresseSuivi = new URL(coach.url()).pathname;
      await expect(coach).toHaveTitle('Athlete coaching · RUNAX');
      await expect(coach.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(coach.getByRole('heading', { level: 1 })).toHaveText(`Coaching for ${pseudos.athlete}`);
      await expect(pageCoach.getByText('No programs yet.', { exact: true })).toBeVisible();

      // Un brouillon vide est refusé champ par champ, en anglais ; ce qui est saisi reste.
      await coach.getByLabel('Program title').fill('ab');
      await coach.getByRole('button', { name: 'Create the draft', exact: true }).click();
      await expect(coach.getByText('Correct the fields shown.')).toBeVisible();
      await expect(coach.getByText('The title must contain at least 3 characters.')).toBeVisible();
      await expect(coach.getByText('The program must contain at least 10 characters.')).toBeVisible();
      await expect(coach.getByLabel('Program title')).toHaveValue('ab');
      await expect(coach.getByLabel('Program title')).toHaveAttribute('aria-invalid', 'true');
      await expect(coach.getByLabel('Content')).toHaveAttribute('aria-invalid', 'true');
      await verifierAccessibilite(coach);

      // Le brouillon, puis sa correction : l'athlète ne voit rien tant que le programme n'est pas publié.
      await coach.getByLabel('Program title').fill('Brouillon de test');
      await coach.getByLabel('Content').fill(contenu);
      await coach.getByRole('button', { name: 'Create the draft', exact: true }).click();
      await expect(
        coach.getByRole('status').filter({ hasText: 'Program saved as a draft. Publish it when it is ready.' }),
      ).toBeVisible();
      const programme = pageCoach.getByRole('article');
      await expect(programme.locator('.carte-sortie__meta')).toHaveText(
        /^Draft · edited on [A-Z][a-z]+ \d{1,2}, \d{4}$/,
      );
      await programme.getByText('Edit this program', { exact: true }).click();
      await programme.getByLabel('Program title').fill(titre);
      await programme.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(
        programme.getByRole('status').filter({ hasText: 'If it is published, the athlete sees the new version right' }),
      ).toBeVisible();
      await expect(programme.getByRole('heading', { level: 3 })).toHaveText(titre);
      await athlete.goto('/en/mon-espace/coaching');
      await expect(principal.getByText('No published program yet.', { exact: true })).toBeVisible();

      // Publié : le retour, l'avis, le statut et les boutons sont en anglais.
      await programme.getByRole('button', { name: 'Publish', exact: true }).click();
      await expect(coach).toHaveURL(new RegExp(`${adresseSuivi}\\?avis=programme-publie$`));
      await expect(
        coach
          .getByRole('status')
          .filter({ hasText: 'Program published. The athlete sees it while the coaching is active.' }),
      ).toBeVisible();
      await expect(programme.locator('.carte-sortie__meta')).toHaveText(
        /^Published · edited on [A-Z][a-z]+ \d{1,2}, \d{4} · last published on [A-Z][a-z]+ \d{1,2}, \d{4}$/,
      );
      await expect(programme.locator('.btn-row').first().getByRole('button')).toHaveText([
        'Move back to draft',
        'Archive',
      ]);
      await verifierAccessibilite(coach);

      // 6. Le programme publié : tel que le coach l'a écrit, avec son pseudo et la date en anglais.
      await athlete.goto('/en/mon-espace/coaching');
      await expect(principal.getByRole('heading', { level: 3, name: titre, exact: true })).toBeVisible();
      await expect(principal.getByText(contenu, { exact: true })).toBeVisible();
      await expect(
        principal.getByText(new RegExp(`^By ${pseudos.coach} · published on [A-Z][a-z]+ \\d{1,2}, \\d{4}$`)),
      ).toBeVisible();
      await verifierAccessibilite(athlete);
      await athlete.goto('/mon-espace/coaching');
      await expect(athlete.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(principal.getByText(new RegExp(`^Par ${pseudos.coach} · publié le \\d`))).toBeVisible();

      // 7. Le fil : l'athlète écrit, le coach lit. La page est en anglais, le message tel qu'il est écrit, avec ses lignes.
      const question = `Question de test ${suffixe}.\nSeconde ligne.`;
      const heure = /^You · [A-Z][a-z]+ \d{1,2}, \d{4} at \d{1,2}:\d{2} [ap]\.m\.$/;
      await athlete.goto('/en/mon-espace/messages');
      await expect(athlete).toHaveTitle('Messages · RUNAX');
      await verifierAccessibilite(athlete);
      await principal.getByRole('link', { name: pseudos.coach, exact: true }).click();
      await expect(athlete).toHaveURL(/\/en\/mon-espace\/messages\/[0-9a-f-]{36}$/);
      await expect(athlete.getByRole('heading', { level: 1 })).toHaveText(`Thread with ${pseudos.coach}`);
      await expect(principal.getByText('No message yet.', { exact: true })).toBeVisible();
      const envoyer = athlete.getByRole('button', { name: 'Send', exact: true });
      await envoyer.click();
      await expect(athlete.getByRole('alert').filter({ hasText: 'Write a message.' })).toBeVisible();
      await athlete.getByLabel('Message', { exact: true }).fill(question);
      await envoyer.click();
      await expect(athlete.getByRole('status').filter({ hasText: 'Message sent.' })).toBeVisible();
      await expect(athlete.getByLabel('Message', { exact: true })).toHaveValue('');
      const recu = principal.getByRole('article');
      await expect(recu.locator('.carte-sortie__meta')).toHaveText(heure);
      expect(await recu.locator('.texte-libre').evaluate((p) => (p as HTMLElement).innerText)).toBe(question);
      await verifierAccessibilite(athlete);
      await coach.goto('/en/mon-espace/messages');
      await pageCoach.getByRole('link', { name: pseudos.athlete, exact: true }).click();
      await expect(coach.getByRole('heading', { level: 1 })).toHaveText(`Thread with ${pseudos.athlete}`);
      await expect(pageCoach.getByRole('article').locator('.carte-sortie__meta')).toHaveText(/^Athlete · [A-Z]/);
      await verifierAccessibilite(coach);

      // 8. L'athlète met fin au suivi en anglais : le programme n'est plus visible.
      await athlete.goto('/en/mon-espace/coaching');
      await athlete.getByRole('button', { name: 'End the coaching', exact: true }).click();
      await expect(athlete).toHaveURL(/\/en\/mon-espace\/coaching\?avis=suivi-termine$/);
      await expect(
        athlete
          .getByRole('status')
          .filter({ hasText: 'Coaching ended. The published programs are no longer visible to you.' }),
      ).toBeVisible();
      await expect(principal.getByRole('heading', { name: titre })).toHaveCount(0);
      await expect(principal.getByText('No coach assigned yet.', { exact: true })).toBeVisible();

      // 9. Une nouvelle proposition, refusée en anglais, sans cocher la case : le coach ne voit rien.
      await proposer();
      await athlete.goto('/en/mon-espace/coaching');
      await athlete.getByRole('button', { name: 'Decline', exact: true }).click();
      await expect(athlete).toHaveURL(/\/en\/mon-espace\/coaching\?avis=proposition-refusee$/);
      await expect(
        athlete.getByRole('status').filter({ hasText: 'Proposal declined. This coach sees nothing about you.' }),
      ).toBeVisible();
      await expect(principal.getByText('No pending proposal.', { exact: true })).toBeVisible();
      await coach.goto('/en/mon-espace/coach');
      await expect(coach.getByText(/^No athletes assigned yet\./)).toBeVisible();
      await expect(coach.getByText(pseudos.athlete)).toHaveCount(0);
      // Le suivi terminé n'existe plus pour le coach, dans aucune langue.
      for (const adresse of [adresseSuivi, adresseSuivi.replace(/^\/en/, '')]) {
        expect((await coach.goto(adresse))?.status(), adresse).toBe(404);
      }
    } finally {
      for (const page of [equipe, coach, athlete]) await page.context().close();
    }
  });

  test('Mon espace en anglais, sixième partie : poste de pilotage, profil de coureur, académie, performance et messages', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(150_000);
    const suffixe = randomBytes(3).toString('hex');
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const principal = page.getByRole('main');
    /** Page de Mon espace en anglais : langue, titre de l'onglet, hors indexation, puis accessibilité et lecture. */
    const ouvrirPage = async (adresse: string, onglet: string) => {
      await page.goto(`/en/mon-espace/${adresse}`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle(`${onglet} · RUNAX`);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await verifierAccessibilite(page);
    };
    try {
      await inscrireEnAnglais(page, `test-langue-${suffixe}`);

      // 1. Poste de pilotage sans séance. Un délai refusé se lit sous son champ, et la saisie reste.
      await ouvrirPage('pilotage', 'Training dashboard');
      await expect(principal.getByText('0 sessions with a perceived effort.')).toBeVisible();
      const actif = page.getByLabel('Remind me if I have not logged a session');
      const delai = page.getByLabel('Delay in days');
      const garder = page.getByRole('button', { name: 'Save the reminder' });
      await actif.check();
      await delai.fill('20');
      await garder.click();
      await expect(page.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(delai).toHaveAccessibleDescription(/must be a number of days between 1 and 14\.$/);
      await expect(delai).toHaveValue('20');
      await expect(actif).toBeChecked();
      await verifierAccessibilite(page);

      // Le rappel gardé donne aussitôt un premier rappel : aucune séance au journal. Une fois lu, il sort de la liste.
      await delai.fill('1');
      await garder.click();
      await expect(page.getByRole('status').filter({ hasText: 'Reminder saved.' })).toBeVisible();
      await expect(delai).toHaveValue('1');
      await expect(actif).toBeChecked();
      await expect(principal.getByText('No session logged for 1 day.', { exact: true })).toBeVisible();
      await verifierAccessibilite(page);
      await page.getByRole('button', { name: 'Mark as read' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Reminder marked as read.' })).toBeVisible();
      await expect(principal.getByText('No pending reminder.', { exact: true })).toBeVisible();

      // 2. Profil de coureur : refus champ par champ, saisie gardée, puis enregistrement.
      await ouvrirPage('onboarding', 'Runner profile');
      const objectif = `Objectif de test ${suffixe}`;
      await page.getByLabel('Goal', { exact: true }).fill(objectif);
      await page.getByLabel('Weekly volume (minutes)').fill('5000');
      await page.getByRole('button', { name: 'Save the profile' }).click();
      await expect(page.getByLabel('Weekly volume (minutes)')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.getByLabel('Goal', { exact: true })).toHaveValue(objectif);
      await verifierAccessibilite(page);
      await page.getByLabel('Weekly volume (minutes)').fill('150');
      await page.getByRole('button', { name: 'Save the profile' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Runner profile saved.' })).toBeVisible();

      // 3. Académie : un module dit la séance qui lui manque ; un module lu le dit, à la place de son bouton, et la page
      // le garde.
      await ouvrirPage('academie', 'Academy');
      const lecon = (nom: string) => principal.getByRole('article').filter({ hasText: nom });
      await expect(lecon('Reading perceived effort').getByRole('link', { name: 'Log a session' })).toBeVisible();
      const volume = lecon('Keeping the volume you declared');
      await volume.getByRole('button', { name: 'Mark as read' }).click();
      await expect(volume.getByRole('status')).toHaveText('Module marked as read.');
      await expect(volume.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
      await expect(principal.getByText(/Modules read: 1 of \d+ offered\./)).toBeVisible();
      await verifierAccessibilite(page);
      await page.reload();
      await expect(volume.getByText('Done.', { exact: true })).toBeVisible();

      // 4. Performance, sans séance puis avec une séance du jour : nombres, dates et tableau à l'anglaise.
      await ouvrirPage('performance', 'Performance');
      await expect(principal.getByText(/^No data yet\./)).toBeVisible();
      await page.goto('/en/mon-espace/sorties/nouvelle');
      const titre = `Sortie de test ${suffixe}`;
      await page.getByLabel('Title (optional)').fill(titre);
      await page.getByLabel('Distance (km)').fill('10.2');
      await page.getByLabel('Duration', { exact: true }).fill('52:30');
      await page.getByLabel('Perceived effort, from 1 to 10 (optional)').fill('6');
      await page.getByRole('button', { name: 'Save the run' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      await ouvrirPage('performance', 'Performance');
      await expect(principal.getByText(`Longest distance: 10.2 km, ${titre}`, { exact: true })).toBeVisible();
      await expect(principal.getByText(/^10 km: 52:30 \(/)).toBeVisible();
      await expect(principal.getByText('Half marathon: no run between the distance and 2% more')).toBeVisible();
      const tableau = page.getByRole('region', { name: 'Table of 7-day windows' });
      await tableau.focus();
      await expect(tableau).toBeFocused();
      await expect(tableau.getByRole('columnheader')).toHaveText([
        'Window end',
        'Sessions',
        'Distance',
        'Duration',
        'Load',
        'No effort rating',
      ]);
      await expect(tableau.getByRole('row').last().getByRole('cell')).toHaveText([
        '1',
        '10.2 km',
        '53 min',
        '315',
        '0',
      ]);
      await expect(tableau.getByRole('row').last().getByRole('rowheader')).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
      // Sa légende, au-dessus, se lit en entier : elle ne défile pas avec un tableau plus large que l'écran.
      const legende = principal.getByText(/^Each row is a 7-day window\./);
      await legende.scrollIntoViewIfNeeded();
      await expect(legende).toBeInViewport({ ratio: 1 });
      // Une intensité et son nombre de séances se lisent côte à côte, avec leur barre.
      expect(
        await principal.locator('.bande-intensite').evaluateAll((bandes) =>
          bandes.map((bande) => {
            const [nom, , nombre] = [...bande.children].map((element) => element.getBoundingClientRect().top);
            return Math.abs(nom! - nombre!) < 4;
          }),
        ),
      ).toEqual([true, true, true, true]);
      // Chaque période : son bouton se distingue des autres ; les libellés des graphiques se lisent, au téléphone aussi.
      const periodes = principal.getByRole('navigation', { name: 'Period' });
      for (const [periode, texte, graphiques] of [
        ['Day', 'Today: 1 run, 10.2 km, 53 min. These totals come only from the log.', 2],
        ['Month', 'Kilometres per week', 3],
        ['Year', 'Kilometres per month', 3],
      ] as const) {
        await periodes.getByRole('link', { name: periode }).click();
        await expect(principal.getByText(texte, { exact: true })).toBeVisible();
        await expect(periodes.getByRole('link', { name: periode })).toHaveAttribute('aria-current', 'page');
        // Le fond change en transition : on attend qu'un seul bouton soit rempli, celui de la période.
        await expect
          .poll(() =>
            periodes
              .getByRole('link')
              .evaluateAll((liens) =>
                liens
                  .filter((lien) => getComputedStyle(lien).backgroundColor !== 'rgba(0, 0, 0, 0)')
                  .map((lien) => lien.textContent),
              ),
          )
          .toEqual([periode]);
        expect(await libellesDesGraphiques(page)).toEqual(Array(graphiques).fill({ lisibles: true, separes: true }));
        await verifierAccessibilite(page);
      }

      // Une séance facile de plus : deux intensités à une séance chacune donnent deux barres de même longueur.
      await page.goto('/en/mon-espace/sorties/nouvelle');
      await page.getByLabel('Distance (km)').fill('21.35');
      await page.getByLabel('Duration', { exact: true }).fill('2:20:00');
      await page.getByLabel('Perceived effort, from 1 to 10 (optional)').fill('3');
      await page.getByRole('button', { name: 'Save the run' }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      await page.goto('/en/mon-espace/performance');
      const [facile, soutenu] = await principal
        .locator('.bande-intensite__plein')
        .evaluateAll((barres) => barres.map((barre) => Math.round(barre.getBoundingClientRect().width)));
      expect(facile).toBeGreaterThan(0);
      expect(soutenu).toBe(facile);
      // Le tableau défile, ses lignes ne se coupent pas : « 31.55 km » reste d'un seul tenant, au téléphone aussi.
      await expect(tableau.getByRole('cell', { name: '31.55 km' })).toHaveCount(1);
      const hauteurs = await tableau
        .locator('tbody tr')
        .evaluateAll((lignes) => lignes.map((ligne) => ligne.getBoundingClientRect().height));
      expect(Math.max(...hauteurs) - Math.min(...hauteurs)).toBeLessThanOrEqual(1);

      // 5. Messages, sans suivi : la page dit quand un fil s'ouvre.
      await ouvrirPage('messages', 'Messages');
      await expect(principal.getByText(/^No thread yet\. A thread opens when a coaching/)).toBeVisible();
    } finally {
      await page.context().close();
    }
  });

  test('Clubs, challenges et événements en anglais : création, refus, modification, départ et suppression sans quitter la langue', async ({
    browser,
  }, testInfo) => {
    test.skip(
      !enPostgres(),
      'Parcours joué sur PostgreSQL seulement : créer un club demande une adresse confirmée, et le second serveur ne ' +
        'traite pas la file des courriels ; avec PostgreSQL, la file est commune et le premier serveur l’envoie.',
    );
    testInfo.setTimeout(240_000);
    const suffixe = randomBytes(3).toString('hex');
    const pseudo = `test-langue-${suffixe}`;
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const titre = page.getByLabel('Title', { exact: true });
    const avis = (texte: string) => page.getByRole('status').filter({ hasText: texte });
    const supprimer = async (volet: string) => {
      await page.getByText(volet, { exact: true }).click();
      await page.getByRole('button', { name: 'Delete permanently' }).click();
    };
    try {
      await inscrireEnAnglais(page, pseudo);

      // 1. Sans adresse confirmée, la page dit quoi faire, en anglais ; puis le club s'ouvre sur sa page anglaise.
      await page.goto('/en/communaute/clubs');
      await expect(page).toHaveURL(/\/en\/clubs$/);
      await expect(
        page.getByRole('note').filter({ hasText: 'first open the link we sent you by email' }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Create the club' })).toHaveCount(0);
      await verifierAccessibilite(page);
      const message = await attendreCourriel(`${pseudo}@example.test`, '/compte/verifier#jeton=');
      await page.goto(`/en${lienDe(message, '/compte/verifier')}`);
      await page.getByRole('button', { name: 'Confirm my address' }).click();
      await expect(avis('Address confirmed')).toBeVisible();
      await page.goto('/en/clubs');
      await page.getByLabel('Club name').fill(`Club de test ${suffixe}`);
      await page.getByRole('button', { name: 'Create the club' }).click();
      const club = `/en/clubs/club-de-test-${suffixe}`;
      await expect(page).toHaveURL(new RegExp(`${club}$`));
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByText('No run shared by members over these four weeks.')).toBeVisible();
      await verifierAccessibilite(page);

      // Une sortie, une invitation et une annulation : pages, refus et réponses en anglais.
      await page.getByRole('link', { name: 'Propose a run' }).click();
      await page.getByLabel('Title', { exact: true }).fill(`Run de test ${suffixe}`);
      await page.getByLabel('Meeting place').fill('Parc de test');
      await page.getByLabel('Day', { exact: true }).fill('2020-01-01');
      await page.getByLabel('Start time').fill('18:30');
      await page.getByRole('button', { name: 'Propose the run' }).click();
      await expect(page.getByLabel('Day', { exact: true })).toHaveAccessibleDescription(/must be in the future\.$/);
      await page.getByRole('button', { name: 'Create the link' }).click();
      const lien = page.getByLabel('Invitation link', { exact: true });
      await expect(lien).toHaveValue(/\/en\/clubs\/invitation\/[\w-]{43}$/);
      await verifierAccessibilite(page);
      const invitation = new URL(await lien.inputValue()).pathname;
      await page.getByLabel('Day', { exact: true }).fill(ajouterJoursIso(dateDuJour(new Date()), 3));
      await page.getByRole('button', { name: 'Propose the run' }).click();
      await expect(page).toHaveURL(/\/en\/communaute\/evenements\/[0-9a-f-]{36}$/);
      await expect(page.getByText(/at 6:30 p\.m\./)).toBeVisible();
      await page.getByRole('button', { name: 'Maybe' }).click();
      await expect(avis('Answer saved.')).toBeVisible();
      await page.locator('summary', { hasText: 'Cancel the run' }).click();
      await page.locator('details[open]').getByRole('button', { name: 'Cancel the run' }).click();
      await expect(page.getByRole('note').filter({ hasText: 'This run is cancelled.' })).toBeVisible();
      await verifierAccessibilite(page);
      await page.goto(invitation);
      await expect(page.getByText('You are already a member of this club.')).toBeVisible();
      await verifierAccessibilite(page);
      await page.goto('/en/mon-espace/notifications');
      await expect(page.getByText(/^No notification yet\./)).toBeVisible();
      await page.getByLabel(/^An extra email/).check();
      await page.getByRole('button', { name: 'Save my choices' }).click();
      await expect(avis('Settings saved.')).toBeVisible();
      await verifierAccessibilite(page);

      // 2. Un challenge du club : période refusée sous sa date, puis page anglaise, dates écrites à l'anglaise.
      await page.goto('/en/communaute/challenges');
      await titre.fill(`Challenge de test ${suffixe}`);
      await page.getByLabel('Start').fill('2027-03-10');
      await page.getByLabel('End').fill('2027-03-01');
      await page.getByLabel('Club').selectOption({ label: `Club de test ${suffixe}` });
      await page.getByRole('button', { name: 'Create the challenge' }).click();
      await expect(page.getByLabel('End')).toHaveAccessibleDescription(/the end comes after the start\.$/);
      await expect(page.getByLabel('Club').locator('option:checked')).toHaveText(`Club de test ${suffixe}`);
      await verifierAccessibilite(page);
      await page.getByLabel('End').fill('2027-03-31');
      await page.getByRole('button', { name: 'Create the challenge' }).click();
      await expect(page).toHaveURL(/\/en\/communaute\/challenges\/[0-9a-f-]{36}$/);
      const challenge = page.url();
      await expect(page.getByText('From March 10, 2027 to March 31, 2027.')).toBeVisible();
      await verifierAccessibilite(page);

      // 3. Un événement : modifié, puis supprimé en deux gestes. La liste, en anglais, le dit.
      await page.goto('/en/communaute/evenements');
      await titre.fill(`Sortie de test ${suffixe}`);
      await page.getByLabel('Place').fill('Parc de test');
      await page.getByLabel('Date').fill('2027-04-18');
      await page.getByRole('button', { name: 'Publish the event' }).click();
      await expect(page.getByText('Parc de test · April 18, 2027.')).toBeVisible();
      await verifierAccessibilite(page);
      await page.getByLabel('Place').fill('Stade de test');
      await page.getByRole('button', { name: 'Save the changes' }).click();
      await expect(avis('Changes saved.')).toBeVisible();
      await expect(page.getByText('Stade de test · April 18, 2027.')).toBeVisible();
      await supprimer('Delete the event');
      await expect(page).toHaveURL(/\/en\/communaute\/evenements\?avis=supprime$/);
      await expect(avis('It has been deleted.')).toBeVisible();
      await verifierAccessibilite(page);

      // 4. Le seul membre quitte son club : la liste anglaise dit qu'il est supprimé, et son challenge l'est aussi.
      await page.goto('/en/clubs');
      await page.getByRole('link', { name: `Club de test ${suffixe}` }).click();
      await page.locator('summary', { hasText: 'Leave the club' }).click();
      await page.locator('details[open]').getByRole('button', { name: 'Leave the club' }).click();
      await expect(page).toHaveURL(/\/en\/clubs\?avis=club-supprime$/);
      await expect(avis('You were its only member, so it is deleted, along with its challenges.')).toBeVisible();
      await verifierAccessibilite(page);
      expect((await page.goto(challenge))?.status()).toBe(404);
    } finally {
      await page.context().close();
    }
  });

  test('Modération en anglais, sans décision : connexion demandée dans la langue, page vide, puis suite d’un signalement', async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const vise = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudoVise = `test-langue-${randomBytes(3).toString('hex')}`;
    const principal = page.getByRole('main');
    try {
      await page.goto('/en/mon-espace/moderation');
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?suite=%2Fmon-espace%2Fmoderation$/);
      await inscrireEnAnglais(page, `test-langue-${randomBytes(3).toString('hex')}`);
      await (await ouvrirPlus(page)).getByRole('link', { name: 'Moderation', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/moderation$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page).toHaveTitle('Moderation · RUNAX');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Moderation');
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('a')).toHaveText(['Home', 'My space']);
      await attendreDansPlus(page, 'Moderation');
      await expect(principal.getByRole('heading', { level: 2 })).toHaveText([
        'Decisions about your content',
        'Your reports',
      ]);
      for (const texte of ['No decision concerns your content.', 'You have not sent any reports.']) {
        await expect(principal.getByText(texte, { exact: true })).toBeVisible();
      }
      const decisions = page.getByRole('region', { name: 'Decisions about your content' });
      await expect(decisions.getByRole('link', { name: 'My profile', exact: true })).toHaveAttribute(
        'href',
        '/en/mon-espace/profil',
      );
      await verifierAccessibilite(page);

      // Un membre ouvre son profil ; la personne le signale depuis sa page publique.
      await inscrireEnAnglais(vise, pseudoVise);
      await vise.goto('/en/mon-espace/profil');
      await vise.getByLabel('Make my profile visible to signed-in members').check();
      await vise.getByRole('button', { name: 'Save the profile' }).click();
      await expect(vise.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
      await page.goto(`/en/communaute/membres/${pseudoVise}`);
      const signalement = page.locator('section[aria-labelledby="actions-titre"] details.signalement');
      await signalement.locator('summary').click();
      await signalement.getByLabel('Reason for the report').selectOption('harcelement');
      await signalement.getByRole('button', { name: 'Send the report' }).click();
      await expect(signalement.getByRole('status')).toBeVisible();

      // Suite du signalement, en anglais, sans le nom de la personne visée ; en français sur la page française.
      await page.goto('/en/mon-espace/moderation');
      const envoyes = page.getByRole('table', { name: 'Reports sent, most recent first' });
      await expect(envoyes.getByRole('columnheader')).toHaveText(['Sent on', 'Content', 'Reason', 'Outcome']);
      await expect(envoyes.getByRole('row').nth(1).getByRole('cell')).toHaveText([
        /^[A-Z][a-z]+ \d{1,2}, \d{4}$/,
        'A profile',
        'Harassment or threat',
        'Under review',
      ]);
      expect(await page.innerText('body')).not.toContain(pseudoVise);
      await verifierAccessibilite(page);
      await page.goto('/mon-espace/moderation');
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await expect(page.getByRole('table').getByRole('row').nth(1).getByRole('cell')).toHaveText([
        /^\d{1,2}(?:er)? [a-zéû]+ \d{4}$/,
        'Un profil',
        'Harcèlement ou menace',
        'En cours d’examen',
      ]);
    } finally {
      await page.context().close();
      await vise.context().close();
    }
  });

  test('Modération en anglais : décision écrite en anglais par l’équipe, lue et contestée dans la langue, puis levée', async ({
    browser,
  }, testInfo) => {
    test.skip(
      !enPostgres(),
      'Parcours joué sur PostgreSQL seulement : partager une sortie et décider exigent une adresse confirmée, et le ' +
        'second serveur ne traite pas la file des courriels ; avec PostgreSQL, la file est commune et le premier ' +
        'serveur l’envoie.',
    );
    testInfo.setTimeout(180_000);
    const suffixe = randomBytes(3).toString('hex');
    const pseudo = `test-langue-${suffixe}`;
    const pseudoSignaleur = `test-signaleur-${suffixe}`;
    const courrielEquipe = `admin-moderation-langues-${testInfo.project.name}-r${testInfo.retry}@example.test`;
    const titre = `Sortie de test ${suffixe}`;
    const explication = `Test text ${suffixe}: the title repeats a commercial link.`;
    const contestation = `Test text ${suffixe}: this link leads to the club website, nothing is sold there.`;
    const reponse = `Test text ${suffixe}: run restored after a second reading.`;
    const DATE = '[A-Z][a-z]+ \\d{1,2}, \\d{4}';
    const DEMANDE_ANGLAIS =
      'Cette personne reçoit ses courriels en anglais. Votre texte lui est montré tel quel : écrivez-le en anglais.';
    const auteur = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const signaleur = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const equipe = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const suivis = signaleur.getByRole('table', { name: 'Reports sent, most recent first' });
    try {
      // 1. L'auteur, inscrit en anglais, confirme son adresse et partage une sortie ; un autre membre la signale depuis
      // sa page.
      await inscrireEnAnglais(auteur, pseudo);
      const confirmation = await attendreCourriel(`${pseudo}@example.test`, '/compte/verifier#jeton=');
      await auteur.goto(`/en${lienDe(confirmation, '/compte/verifier')}`);
      await auteur.getByRole('button', { name: 'Confirm my address' }).click();
      await expect(auteur.getByRole('status').filter({ hasText: 'Address confirmed' })).toBeVisible();
      await auteur.goto('/en/mon-espace/sorties/nouvelle');
      await auteur.getByLabel('Run date').fill('2026-11-15');
      await auteur.getByLabel('Title (optional)').fill(titre);
      await auteur.getByLabel('Distance (km)').fill('10.2');
      await auteur.getByLabel('Duration', { exact: true }).fill('52:30');
      await auteur.getByRole('button', { name: 'Save the run' }).click();
      await expect(auteur).toHaveURL(/\/en\/mon-espace\/sorties\/[0-9a-f-]{36}$/);
      const sortieId = auteur.url().split('/').pop() ?? '';
      await auteur.getByLabel('Shared with signed-in members').check();
      await auteur.getByLabel(/^I understand that the title/).check();
      await auteur.getByRole('button', { name: 'Save visibility' }).click();
      await expect(auteur.getByRole('status').filter({ hasText: 'Run shared with members' })).toBeVisible();
      await inscrireEnAnglais(signaleur, pseudoSignaleur);
      await signaleur.goto(`/en/communaute/sorties/${sortieId}`);
      const signalement = signaleur.locator('section[aria-labelledby="signaler-titre"] details.signalement');
      await signalement.locator('summary').click();
      await signalement.getByLabel('Reason for the report').selectOption('spam');
      await signalement.getByRole('button', { name: 'Send the report' }).click();
      await expect(signalement.getByRole('status')).toBeVisible();

      // 2. L'équipe travaille en français ; la carte lui demande d'écrire l'explication en anglais.
      await inscrire(equipe, `test-equipe-${suffixe}`, courrielEquipe);
      const message = await attendreCourriel(courrielEquipe, '/compte/verifier#jeton=');
      await equipe.goto(lienDe(message, '/compte/verifier'));
      await equipe.getByRole('button', { name: 'Confirmer mon adresse' }).click();
      await expect(equipe.getByRole('status').filter({ hasText: 'Adresse confirmée' })).toBeVisible();
      await equipe.goto('/administration/signalements');
      const carte = equipe.getByRole('article').filter({ hasText: titre });
      await expect(carte.getByText(DEMANDE_ANGLAIS, { exact: true })).toBeVisible();
      const zone = carte.getByLabel('Explication pour l’auteur (pour masquer)');
      await expect(zone).toHaveAttribute('lang', 'en');
      await expect(zone).toHaveAccessibleDescription(new RegExp(DEMANDE_ANGLAIS));
      await verifierAccessibilite(equipe);
      await carte.getByLabel('Règle enfreinte (pour masquer)').selectOption('spam');
      await zone.fill(explication);
      await carte.getByRole('button', { name: 'Masquer le contenu' }).click();
      await expect(carte.getByText(/Contenu masqué le/)).toBeVisible();

      // 3. La personne qui a signalé apprend le retrait, sans l'explication adressée à l'auteur.
      await signaleur.goto('/en/mon-espace/moderation');
      await expect(suivis.getByRole('row').nth(1).getByRole('cell')).toHaveText([
        new RegExp(`^${DATE}$`),
        'A run',
        'Spam or advertising',
        new RegExp(`^Content removed by the team \\(on ${DATE}\\)$`),
      ]);
      expect(await signaleur.innerText('body')).not.toContain(explication);

      // 4. L'auteur reçoit l'avis en anglais ; le tableau de bord le mène à la décision, avec ses motifs.
      const avis = await attendreCourriel(`${pseudo}@example.test`, '/mon-espace/moderation');
      expect(avis.sujet).toBe('A moderation decision concerns your RUNAX account');
      await auteur.goto('/en/mon-espace');
      await auteur
        .getByRole('main')
        .getByRole('link', { name: 'Read the decision and appeal it', exact: true })
        .click();
      await expect(auteur).toHaveURL(/\/en\/mon-espace\/moderation$/);
      const decision = auteur.getByRole('article').filter({ hasText: titre });
      await expect(decision.locator('.carte-sortie__meta')).toHaveText(
        new RegExp(`^Decision of ${DATE} · Content hidden$`),
      );
      await expect(decision.getByRole('link', { name: titre, exact: true })).toHaveAttribute(
        'href',
        `/en/mon-espace/sorties/${sortieId}`,
      );
      await expect(decision).toContainText(
        'Rule applied: No spam or advertising. No repeated messages, commercial links or unsolicited promotion.',
      );
      await expect(decision.getByText(explication, { exact: true })).toBeVisible();
      await expect(
        decision.getByText('Decision made by a person on the RUNAX team, without any automated tool.', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        decision.getByText(
          new RegExp(
            `^You can appeal this decision until ${DATE} at \\d{1,2}:\\d{2} [ap]\\.m\\. \\(Montréal time\\)\\.$`,
          ),
        ),
      ).toBeVisible();
      expect(await auteur.innerText('body')).not.toContain(pseudoSignaleur);
      await verifierAccessibilite(auteur);

      // 5. Une contestation trop courte est refusée en anglais et reste dans le champ ; complète, elle est envoyée.
      await decision.getByText('Appeal this decision', { exact: true }).click();
      const pourquoi = decision.getByLabel('Why are you appealing this decision?');
      const envoyer = decision.getByRole('button', { name: 'Send the appeal', exact: true });
      await pourquoi.fill('No.');
      await envoyer.click();
      await expect(decision.getByRole('alert').filter({ hasText: 'Correct the fields shown.' })).toBeVisible();
      await expect(decision.getByText('Your explanation must contain at least 10 characters.')).toBeVisible();
      await expect(pourquoi).toHaveValue('No.');
      await expect(pourquoi).toHaveAttribute('aria-invalid', 'true');
      await verifierAccessibilite(auteur);
      await pourquoi.fill(contestation);
      await envoyer.click();
      await expect(decision.getByText('Appeal under review', { exact: true })).toBeVisible();
      await expect(decision.getByText(new RegExp(`^Your appeal of ${DATE}:$`))).toBeVisible();
      await expect(decision.getByText(contestation, { exact: true })).toBeVisible();
      await expect(envoyer).toHaveCount(0);

      // 6. L'équipe répond en anglais elle aussi ; la contestation acceptée lève la décision.
      await equipe.goto('/administration/contestations');
      const aExaminer = equipe.getByRole('article').filter({ hasText: titre });
      await expect(aExaminer.getByText(contestation, { exact: true })).toBeVisible();
      await expect(aExaminer.getByText(DEMANDE_ANGLAIS, { exact: true })).toBeVisible();
      await expect(aExaminer.getByLabel('Réponse à l’auteur')).toHaveAttribute('lang', 'en');
      await verifierAccessibilite(equipe);
      await aExaminer.getByLabel('Accepter : lever la décision et rétablir le contenu').check();
      await aExaminer.getByLabel('Réponse à l’auteur').fill(reponse);
      await aExaminer.getByRole('button', { name: 'Enregistrer la réponse' }).click();
      await expect(aExaminer).toHaveCount(0);

      // 7. L'auteur lit la réponse telle qu'écrite ; la personne qui a signalé apprend que la sortie est rétablie.
      await auteur.goto('/en/mon-espace/moderation');
      await expect(decision.locator('.carte-sortie__meta')).toHaveText(
        new RegExp(`^Decision of ${DATE} · Content restored on ${DATE}$`),
      );
      await expect(decision.getByText('Appeal accepted: decision lifted', { exact: true })).toBeVisible();
      await expect(decision.getByText(new RegExp(`^Answer from the team on ${DATE}:$`))).toBeVisible();
      await expect(decision.getByText(reponse, { exact: true })).toBeVisible();
      await verifierAccessibilite(auteur);
      await signaleur.goto('/en/mon-espace/moderation');
      await expect(suivis.getByRole('row').nth(1).getByRole('cell').last()).toHaveText(
        new RegExp(`^Content removed, then restored after re-examination \\(on ${DATE}\\)$`),
      );
      expect(await signaleur.innerText('body')).not.toContain(contestation);
      await verifierAccessibilite(signaleur);
    } finally {
      for (const page of [auteur, signaleur, equipe]) await page.context().close();
    }
  });

  test('connexion en anglais : erreurs des champs, refus, puis retour à la page demandée dans sa langue', async ({
    browser,
  }, testInfo) => {
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    try {
      const motDePasse = await inscrireEnAnglais(page, pseudo);
      // Session fermée en effaçant les témoins ; le choix du bandeau, gardé dans le navigateur, reste.
      await page.context().clearCookies();
      await page.goto('/en/compte/connexion?suite=%2Fen');
      await expect(page).toHaveTitle('Sign in · RUNAX');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      const connecter = page.getByRole('main').getByRole('button', { name: 'Sign in', exact: true });
      // Champs vides : chaque champ dit ce qui manque, dans la langue de la page.
      await connecter.click();
      await expect(page.getByText('Correct the fields shown.')).toBeVisible();
      await expect(page.getByText('Enter a valid email address.')).toBeVisible();
      await expect(page.getByText('Enter your password.')).toBeVisible();
      await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
      // Mauvais mot de passe : le refus est en anglais, l'adresse saisie reste dans le champ.
      await page.getByLabel('Email').fill(`${pseudo}@example.test`);
      await page.getByLabel('Password').fill('pas-le-bon-mot-de-passe');
      await connecter.click();
      await expect(page.getByText('Incorrect email or password.')).toBeVisible();
      await expect(page.getByLabel('Email')).toHaveValue(`${pseudo}@example.test`);
      // Bon mot de passe : retour à la page demandée, en anglais.
      await page.getByLabel('Password').fill(motDePasse);
      await connecter.click();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.en);
      // Déjà connecté : la page de connexion renvoie à la page demandée, dans sa langue.
      await page.goto('/en/compte/connexion?suite=%2Fen');
      await expect(page).toHaveURL(/\/en$/);
    } finally {
      await page.context().close();
    }
  });

  test('inscription en anglais : pays nommés en anglais, refus pour l’âge en anglais, courriels du compte en anglais', async ({
    browser,
  }, testInfo) => {
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    try {
      await page.goto('/en/compte/inscription');
      await refuserTemoins(page, 'Reject all');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create my account');
      const pays = page.getByLabel('Country or region of residence');
      await expect(pays.locator('option').nth(0)).toHaveText('Choose…');
      await expect(pays.locator('option').nth(1)).toHaveText('Canada — Quebec');
      await expect(pays.locator('option[value="DE"]')).toHaveText('Germany');
      await expect(pays.locator('option').last()).toHaveText('Other country');
      // Les pages légales sont traduites : leurs liens restent en anglais.
      const politique = page
        .getByRole('main')
        .getByRole('link', { name: /^privacy policy/ })
        .last();
      await expect(politique).toHaveAttribute('href', '/en/legal/confidentialite');
      await expect(politique).not.toHaveAttribute('hreflang');
      await expect(page.getByRole('main').getByRole('link', { name: 'Sign in' })).toHaveAttribute(
        'href',
        '/en/compte/connexion',
      );

      await page.getByLabel('Public username').fill(pseudo);
      await page.getByLabel('Email').fill(`${pseudo}@example.test`);
      await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'));
      await pays.selectOption('CA-QC');
      await page.getByLabel('Date of birth').fill('2016-05-20');
      await page.getByRole('button', { name: 'Create my account' }).click();
      await expect(
        page.getByText('RUNAX is open from age 14 for Canada — Quebec. You cannot create an account yet.'),
      ).toBeVisible();
      await expect(page.getByText('Read the privacy policy, then tick the box to continue.')).toBeVisible();
      // Les champs déjà remplis restent, sauf le mot de passe et la date refusée.
      await expect(page.getByLabel('Public username')).toHaveValue(pseudo);
      await expect(pays).toHaveValue('CA-QC');

      await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'));
      await page.getByLabel('Date of birth').fill('1990-05-20');
      await page.getByLabel(/I have read the privacy policy/).check();
      await page.getByRole('button', { name: 'Create my account' }).click();
      // Mon espace s'ouvre en anglais : tableau de bord, mise en page et lien d'évitement.
      await expect(page).toHaveURL(/\/en\/mon-espace$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello');
      // Compte créé depuis la page anglaise : ses courriels partent en anglais (page Sécurité, en anglais).
      await page.goto('/en/mon-espace/securite');
      await expect(page.getByLabel('Language of account emails')).toHaveValue('en');
    } finally {
      await page.context().close();
    }
  });

  test('nouvel accord à la politique en anglais, puis sur la page française : le retour est entièrement en anglais', async ({
    browser,
  }, testInfo) => {
    test.skip(!enPostgres(), 'Parcours joué sur PostgreSQL seulement : il modifie la version acceptée dans la base.');
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const client = new pg.Client({ connectionString: process.env.RUNAX_DATABASE_URL, application_name: 'runax-e2e' });
    const demanderNouvelAccord = () =>
      client.query('UPDATE usagers SET politique_version = $2 WHERE pseudo_normalise = $1', [pseudo, '2026-01-01']);
    try {
      await inscrire(page, pseudo);
      await client.connect();

      // 1. L'avis mène à la page anglaise du nouvel accord, avec la page anglaise comme retour.
      await demanderNouvelAccord();
      await page.goto('/en');
      await expect(page.getByText('The privacy policy has changed.')).toBeVisible();
      await page.getByRole('link', { name: /read what changes and accept it/ }).click();
      await expect(page).toHaveURL(/\/en\/compte\/politique\?suite=%2Fen$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('The privacy policy has changed');
      await expect(page.getByText('Light or dark theme kept in your browser.')).toBeVisible();
      await verifierAccessibilite(page);
      // Les droits restent ouverts en anglais : la page Confidentialité et données, traduite, s'ouvre sans l'accord à
      // la nouvelle version, avec l'avis ; un nouvel accord particulier attend l'accord à la politique.
      const droits = page.getByRole('link', { name: 'withdraw a consent or delete your account' });
      await expect(droits).toHaveAttribute('href', '/en/mon-espace/confidentialite');
      await expect(droits).not.toHaveAttribute('hreflang');
      await droits.click();
      await expect(page).toHaveURL(/\/en\/mon-espace\/confidentialite$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy and data');
      await expect(page.getByText('The privacy policy has changed.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete my account' })).toBeVisible();
      await page.getByLabel(/I agree that RUNAX keeps the heart rate of my imported runs/).check();
      await page.getByRole('button', { name: 'Give my consent' }).click();
      await expect(
        page.getByRole('alert').filter({ hasText: 'First accept the current version of the privacy policy.' }),
      ).toBeVisible();
      await page.goto('/en/compte/politique?suite=%2Fen');
      await page.getByRole('button', { name: 'Accept and continue' }).click();
      // Le refus s'affiche en tête du formulaire et sous la case.
      await expect(page.getByText('Tick the box to accept the current version.')).toHaveCount(2);
      await page.getByLabel(/I have read the privacy policy/).check();
      await page.getByRole('button', { name: 'Accept and continue' }).click();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByText('The privacy policy has changed.')).toHaveCount(0);

      // 2. Accord donné sur la page française : la redirection après l'action vers une page anglaise rend de nouveau
      // tout l'arbre, mise en page racine comprise (constaté sans rechargement avec Next.js 16.5) ; le gardien de
      // langue couvre le cas contraire.
      await demanderNouvelAccord();
      await page.goto('/compte/politique?suite=%2Fen');
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
      await page.getByLabel(/J’ai lu la politique de confidentialité/).check();
      await page.getByRole('button', { name: 'Accepter et continuer' }).click();
      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-CA');
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(SIGNATURE.en);
      await expect(page.getByText('The privacy policy has changed.')).toHaveCount(0);
    } finally {
      await client.end().catch(() => undefined);
      await page.context().close();
    }
  });

  test('mot de passe oublié en anglais : demande, lien reçu, nouveau mot de passe, retour à la connexion anglaise', async ({
    browser,
  }, testInfo) => {
    test.skip(
      !enPostgres(),
      'Parcours joué sur PostgreSQL seulement : le second serveur ne traite pas la file des courriels ; avec PostgreSQL, ' +
        'la file est commune et le premier serveur l’envoie.',
    );
    testInfo.setTimeout(120_000);
    const page = await ouvrir(browser, testInfo, SERVEUR_ANGLAIS);
    const pseudo = `test-langue-${randomBytes(3).toString('hex')}`;
    const courriel = `${pseudo}@example.test`;
    const nouveau = randomBytes(12).toString('base64url');
    try {
      await inscrireEnAnglais(page, pseudo);
      await page.context().clearCookies();
      await page.goto('/en/compte/mot-de-passe-oublie');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Forgotten password');
      await page.getByLabel('Account email').fill(courriel);
      await page.getByRole('button', { name: 'Get a link' }).click();
      await expect(
        page.getByText(/^If an account exists for this address, an email with a link valid for 60 minutes/),
      ).toBeVisible();

      // Compte inscrit depuis la page anglaise : courriel en anglais. Le premier serveur, qui traite la file, ne sert
      // que le français : son lien mène à la page française ; le parcours ouvre la page anglaise avec le même jeton.
      const message = await attendreCourriel(courriel, '/compte/reinitialiser#jeton=');
      expect(message.sujet).toBe('Reset your RUNAX password');
      await page.goto(`/en${lienDe(message, '/compte/reinitialiser')}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose a new password');
      await page.getByLabel('New password', { exact: true }).fill(nouveau);
      await page.getByLabel('Confirm the new password').fill(`${nouveau}-autre`);
      await page.getByRole('button', { name: 'Save the new password' }).click();
      await expect(page.getByText('The two passwords do not match.')).toBeVisible();
      await page.getByLabel('New password', { exact: true }).fill(nouveau);
      await page.getByLabel('Confirm the new password').fill(nouveau);
      await page.getByRole('button', { name: 'Save the new password' }).click();
      await expect(page).toHaveURL(/\/en\/compte\/connexion\?reinitialise=1$/);
      await expect(page.getByText(/^Password saved\. All your sessions have been closed/)).toBeVisible();
      // Le même lien ne sert qu'une fois : le refus est en anglais.
      await page.goto(`/en${lienDe(message, '/compte/reinitialiser')}`);
      await page.getByLabel('New password', { exact: true }).fill(nouveau);
      await page.getByLabel('Confirm the new password').fill(nouveau);
      await page.getByRole('button', { name: 'Save the new password' }).click();
      await expect(page.getByText(/^This link is no longer valid/)).toBeVisible();
      // Connexion avec le nouveau mot de passe.
      await page.goto('/en/compte/connexion');
      await page.getByLabel('Email').fill(courriel);
      await page.getByLabel('Password').fill(nouveau);
      await page.getByRole('main').getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page).toHaveURL(/\/en\/mon-espace$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello');
    } finally {
      await page.context().close();
    }
  });
});
