import { defineConfig, devices } from '@playwright/test';

/**
 * Captures d'écran des pages clés (brief, sections 12.5 et 14) : 1440, 375 et 320 px.
 * Lancées en CI (job « Captures ») et versées en artefact ; jamais comparées.
 */
const PORT = 4322;
// Chromium seulement (comme la CI) : profil mobile Pixel 7, largeur imposée.
const mobile = { ...devices['Pixel 7'], deviceScaleFactor: 2 };

export default defineConfig({
  testDir: 'tests/captures',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: '1440', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: '375', use: { ...mobile, viewport: { width: 375, height: 812 } } },
    { name: '320', use: { ...mobile, viewport: { width: 320, height: 640 } } },
  ],
  webServer: {
    command: `npx astro preview --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env['CI'],
  },
});
