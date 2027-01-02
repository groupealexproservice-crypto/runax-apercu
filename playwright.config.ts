import { randomBytes } from 'node:crypto';
import { defineConfig, devices, type ReporterDescription } from '@playwright/test';
import { PORT_SMTP_E2E } from './tests/e2e/courriels';
import { PORT_LANGUES_E2E, PORT_ORGANISATIONS_E2E } from './tests/e2e/serveurs';

const PORT = 3100;
// Données de test, séparées de l'aperçu (.donnees). Le dossier est vidé avant chaque série (global-setup).
const DOSSIER_DONNEES_TEST = '.donnees-e2e';
// Administrateurs de test : un par gabarit, par essai (la CI relance un essai au plus) et par série (comptes,
// coaching, coaching en anglais, modération en anglais, suppression d'un compte par l'équipe, avis d'incident, mesures
// sur un profil, challenges collectifs, messages des connecteurs, partenaires : chaque série crée son propre compte, un même courriel
// ne peut pas servir deux fois). Domaine .test réservé.
const ADMINISTRATEURS_TEST = ['chromium', 'mobile'].flatMap((gabarit) =>
  [0, 1, 2].flatMap((essai) => [
    `admin-${gabarit}-r${essai}@example.test`,
    `admin-coaching-${gabarit}-r${essai}@example.test`,
    `admin-langues-${gabarit}-r${essai}@example.test`,
    `admin-moderation-langues-${gabarit}-r${essai}@example.test`,
    `admin-comptes-${gabarit}-r${essai}@example.test`,
    `admin-avis-${gabarit}-r${essai}@example.test`,
    `admin-profils-${gabarit}-r${essai}@example.test`,
    `admin-challenges-${gabarit}-r${essai}@example.test`,
    `admin-connecteurs-${gabarit}-r${essai}@example.test`,
    `admin-partenaires-${gabarit}-r${essai}@example.test`,
    `admin-indicateurs-${gabarit}-r${essai}@example.test`,
    `admin-bureau-${gabarit}-r${essai}@example.test`,
    `admin-espaces-${gabarit}-r${essai}@example.test`,
    `admin-refus-${gabarit}-r${essai}@example.test`,
    `admin-stages-${gabarit}-r${essai}@example.test`,
    `admin-athlete-${gabarit}-r${essai}@example.test`,
    `admin-marque-${gabarit}-r${essai}@example.test`,
    `admin-organisations-${gabarit}-r${essai}@example.test`,
    `admin-organisations-en-${gabarit}-r${essai}@example.test`,
    `admin-acces-${gabarit}-r${essai}@example.test`,
    `admin-bureau-${gabarit}-r${essai}@example.test`,
    `admin-design-${gabarit}-r${essai}@example.test`,
  ]),
);

// En CI : la liste, des annotations GitHub et un rapport HTML (conservé par la CI en cas d'échec).
const RAPPORTEURS: ReporterDescription[] = process.env.CI
  ? [['list'], ['github'], ['html', { open: 'never' }]]
  : [['list']];

// Secret du connecteur d'essai, tiré au hasard à chaque série. Les processus de test, lancés après, en héritent.
process.env.RUNAX_CONNECTEUR_ESSAI_SECRET ??= randomBytes(32).toString('hex');

const ENV_SERVEUR = {
  ...process.env,
  RUNAX_DATA_DIR: DOSSIER_DONNEES_TEST,
  // Serveurs jetables du harnais seulement : aperçu RACE-MVP-02 et rapport REPORTS-MVP-02, fermés partout ailleurs.
  RUNAX_ENVIRONNEMENT: 'essai',
  RUNAX_RACE_ESSAI: '1',
  RUNAX_REPORTS_ESSAI: '1',
  RUNAX_ADMIN_EMAILS: ADMINISTRATEURS_TEST.join(','),
  // Courriels : capteur SMTP local (global-setup), liste blanche limitée au domaine réservé example.test.
  RUNAX_COURRIEL_MODE: 'smtp',
  RUNAX_SMTP_HOTE: '127.0.0.1',
  RUNAX_SMTP_PORT: String(PORT_SMTP_E2E),
  RUNAX_SMTP_SECURITE: 'aucune',
  RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
  // La file des courriels est traitée chaque seconde : les parcours n'attendent pas une minute.
  RUNAX_TACHES_INTERVALLE_S: '1',
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  globalSetup: './tests/e2e/global-setup.ts',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Les exécuteurs de la CI ont 4 cœurs ; Playwright n'en prendrait que la moitié, et la série approchait la limite du job.
  workers: process.env.CI ? 3 : undefined,
  reporter: RAPPORTEURS,
  // La trace n'est enregistrée qu'en CI, sur un nouvel essai : elle coûte cher en temps de calcul.
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: process.env.CI ? 'on-first-retry' : 'off',
    locale: 'fr-CA',
  },
  // Deux gabarits, bureau et téléphone : la mise en page et l'accessibilité sont contrôlées sur les deux.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      // Le serveur de production doit avoir été construit (npm run build) avant les tests.
      command: `npx next start --keepAliveTimeout 100000 -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: ENV_SERVEUR,
    },
    {
      // Second serveur, anglais publié (RUNAX_LANGUES=fr,en) : seulement pour tests/e2e/langues.spec.ts. Le premier
      // garde la configuration livrée par défaut (français seul). Données dans un sous-dossier, vidé avec le premier ;
      // tâches arrêtées : la file des courriels n'est traitée que par le premier serveur.
      command: `npx next start --keepAliveTimeout 100000 -p ${PORT_LANGUES_E2E}`,
      url: `http://localhost:${PORT_LANGUES_E2E}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...ENV_SERVEUR,
        RUNAX_DATA_DIR: `${DOSSIER_DONNEES_TEST}/langues`,
        RUNAX_TACHES_INTERVALLE_S: '0',
        RUNAX_LANGUES: 'fr,en',
      },
    },
    {
      // Troisième serveur : l'espace des organisations ouvert (docs/organisations.md), pour
      // tests/e2e/organisations-ouvertes.spec.ts. Il traite ses courriels : accepter demande une adresse confirmée.
      command: `npx next start --keepAliveTimeout 100000 -p ${PORT_ORGANISATIONS_E2E}`,
      url: `http://localhost:${PORT_ORGANISATIONS_E2E}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...ENV_SERVEUR,
        RUNAX_DATA_DIR: `${DOSSIER_DONNEES_TEST}/organisations`,
        RUNAX_LANGUES: 'fr,en',
        RUNAX_ORGANISATIONS: 'true',
      },
    },
  ],
});
