/**
 * Deux fichiers choisis coup sur coup : la lecture du premier finit après celle du second. Seul le dernier choix compte, à
 * l'écran comme au journal. Fichiers fictifs ; la lenteur est provoquée dans le navigateur.
 */
import { expect, test, type Page } from '@playwright/test';
import { cote, gpxDeTest } from '../partages/parcours-gpx';
import { gpxFictif } from './fichiers';
import { ouvrirMembre } from './membres';
import { PORT_LANGUES_E2E } from './serveurs';

const SERVEUR = `http://localhost:${PORT_LANGUES_E2E}`;
const LENT = 'premier-choix.gpx';
const mimeType = 'application/gpx+xml';

/** À chaque page, la lecture du fichier LENT attend « finirLaLecture ». */
async function retenirLePremier(page: Page): Promise<void> {
  await page.addInitScript((lent) => {
    const attente = new Promise<void>((finir) => Object.assign(window, { finirLaLecture: finir }));
    for (const methode of ['text', 'arrayBuffer'] as const) {
      const lire = File.prototype[methode] as (this: File) => Promise<unknown>;
      const retenue = async function (this: File) {
        const contenu = await lire.call(this);
        if (this.name === lent) await attente;
        return contenu;
      };
      Object.defineProperty(File.prototype, methode, { configurable: true, value: retenue });
    }
  }, LENT);
}

/** La lecture retenue s'achève, et la page a le temps d'en faire quelque chose. */
const finirLaLecture = (page: Page) =>
  page.evaluate(async () => {
    (window as unknown as { finirLaLecture: () => void }).finirLaLecture();
    await new Promise((suite) => setTimeout(suite, 400));
  });

const LANGUES = [
  {
    langue: 'français',
    prefixe: '',
    positions: 'Utiliser les positions, dans ce navigateur seulement',
    fichier: 'Choisir un fichier GPX, TCX ou FIT',
    resume: (nom: string) => `Résumé de ${nom}`,
    illisible: "Ce fichier n'a pas pu être lu.",
    tropGros: 'Ce fichier dépasse 10 Mo.',
    enregistrer: 'Enregistrer dans mon journal',
    parcours: 'Remplir depuis un fichier GPX du parcours (facultatif)',
    distance: 'Distance (km)',
    montee: 'Montée du tronçon 2 (m)',
    temps: 'Temps visé',
    calculer: 'Calculer les allures',
    lu: /Parcours lu/,
    sansProfil: /Ce fichier n’a pas de profil d’altitude/,
  },
  {
    langue: 'anglais',
    prefixe: '/en',
    positions: 'Use the positions, in this browser only',
    fichier: 'Choose a GPX, TCX or FIT file',
    resume: (nom: string) => `Summary of ${nom}`,
    illisible: 'This file could not be read.',
    tropGros: 'This file is larger than 10 MB.',
    enregistrer: 'Save to my log',
    parcours: 'Fill in from a GPX file of the course (optional)',
    distance: 'Distance in km',
    montee: 'Climb in section 2 (m)',
    temps: 'Goal time',
    calculer: 'Calculate paces',
    lu: /Course read/,
    sansProfil: /This file has no elevation profile/,
  },
] as const;

for (const t of LANGUES) {
  test(`import d’une sortie, en ${t.langue} : le premier fichier, lu en dernier, ne remplace ni le second ni son refus`, async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(120_000);
    const { contexte, page } = await ouvrirMembre(browser, testInfo, 'successifs', {
      baseURL: SERVEUR,
      timezoneId: 'America/Montreal',
    });
    const fichier = page.getByLabel(t.fichier);
    const resume = (nom: string) => page.getByRole('heading', { name: t.resume(nom) });
    const enregistrer = page.getByRole('button', { name: t.enregistrer });
    const commencer = async () => {
      await page.goto(`${t.prefixe}/outils/import`);
      await page.getByLabel(t.positions, { exact: true }).check();
      await fichier.setInputFiles({ name: LENT, mimeType, buffer: gpxFictif(10) });
      await expect(resume(LENT)).toHaveCount(0);
    };
    try {
      await retenirLePremier(page);
      // Le second fichier ne se lit pas, puis il est trop gros : le refus reste, et rien n'est proposé au journal.
      for (const [buffer, refus] of [
        [Buffer.from('aucune trace'), t.illisible],
        [Buffer.alloc(10 * 1024 * 1024 + 1), t.tropGros],
      ] as const) {
        await commencer();
        await fichier.setInputFiles({ name: 'second-choix.gpx', mimeType, buffer });
        const alerte = page.getByRole('alert').filter({ hasText: refus });
        await expect(alerte).toBeVisible();
        await finirLaLecture(page);
        await expect(alerte).toBeVisible();
        await expect(resume(LENT)).toHaveCount(0);
        await expect(enregistrer).toHaveCount(0);
      }
      // Le second fichier se lit : c'est lui qui reste, et lui qui part au journal.
      await commencer();
      await fichier.setInputFiles({ name: 'second-choix.gpx', mimeType, buffer: gpxFictif(12) });
      await expect(resume('second-choix.gpx')).toBeVisible();
      await finirLaLecture(page);
      await expect(resume('second-choix.gpx')).toBeVisible();
      await expect(resume(LENT)).toHaveCount(0);
      await expect(enregistrer).toBeEnabled();
      await enregistrer.click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('second-choix');
      await page.goto(`${t.prefixe}/mon-espace/sorties`);
      await expect(page.getByRole('link', { name: 'second-choix' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'premier-choix' })).toHaveCount(0);
    } finally {
      await contexte.close();
    }
  });

  test(`parcours d’une course, en ${t.langue} : le premier fichier, lu en dernier, ne remplit rien`, async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(90_000);
    const { contexte, page } = await ouvrirMembre(browser, testInfo, 'parc-succ', { baseURL: SERVEUR });
    const envois: string[] = [];
    page.on('request', (requete) => envois.push(`${requete.url()} ${requete.postData() ?? ''}`));
    const fichier = page.getByLabel(t.parcours);
    const parcours = (monteeM: number) =>
      Buffer.from(gpxDeTest({ metres: 10_000, altitude: cote(4000, 6000, monteeM) }));
    const commencer = async () => {
      await page.goto(`${t.prefixe}/mon-espace/performance/strategie`);
      await expect(fichier).toBeEnabled();
      await fichier.setInputFiles({ name: LENT, mimeType, buffer: parcours(120) });
    };
    try {
      await retenirLePremier(page);
      // Le second fichier n'a pas d'altitude : son refus reste, et aucun champ n'est rempli par le premier.
      await commencer();
      await fichier.setInputFiles({
        name: 'second-choix.gpx',
        mimeType,
        buffer: Buffer.from(gpxDeTest({ metres: 10_000 })),
      });
      await expect(fichier).toHaveAccessibleDescription(t.sansProfil);
      await finirLaLecture(page);
      await expect(fichier).toHaveAccessibleDescription(t.sansProfil);
      await expect(page.getByText(t.lu)).toHaveCount(0);
      await expect(page.getByLabel(t.distance)).toHaveValue('');
      // Le second fichier se lit : ses montées restent, à l'écran et dans les champs.
      await commencer();
      await fichier.setInputFiles({ name: 'second-choix.gpx', mimeType, buffer: parcours(60) });
      await expect(page.getByLabel(t.montee)).toHaveValue('60');
      await finirLaLecture(page);
      await expect(page.getByLabel(t.montee)).toHaveValue('60');
      await expect(page.getByText(t.lu)).toContainText(/60\sm/);
      const profil = page.getByRole('img', { name: /\b70\sm/ });
      await expect(profil).toBeVisible();
      // Calculé, puis rouvert à son adresse : c'est toujours le second parcours.
      await page.getByLabel(t.temps).fill('50:00');
      await page.getByLabel('Terrain').selectOption('route');
      await page.getByRole('button', { name: t.calculer }).click();
      await expect(page.getByRole('region').filter({ hasText: /60\sm/ }).first()).toBeVisible();
      await page.goto(page.url());
      await expect(page.getByLabel(t.montee)).toHaveValue('60');
      await expect(profil).toBeVisible();
      // Ni un fichier ni une position n'ont quitté le navigateur.
      expect(envois.length).toBeGreaterThan(0);
      expect(envois.filter((envoi) => /46\.0|73\.5|trkpt/.test(envoi))).toEqual([]);
    } finally {
      await contexte.close();
    }
  });
}
