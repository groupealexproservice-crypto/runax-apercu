import { defineConfig, devices } from '@playwright/test';

const baseURL = (process.env.RUNAX_PREPROD_URL ?? 'http://127.0.0.1:3101').replace(/\/$/, '');

/** Parcours contre la pile déjà démarrée. Aucun serveur Next local n’est lancé ici. */
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'preprod-compose.spec.ts',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'fr-CA',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
