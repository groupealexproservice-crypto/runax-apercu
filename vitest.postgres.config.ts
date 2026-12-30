import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests PostgreSQL (A2) : base locale ou service de l'intégration continue, désignée par RUNAX_TEST_DATABASE_URL.
// Ils restent hors de `npm test`, qui ne demande aucune base.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/postgres/**/*.test.ts'],
    // Migrations appliquées une fois à une base modèle, recopiée pour chaque test (tests/postgres/aide.ts).
    globalSetup: ['tests/postgres/base-modele.ts'],
    environment: 'node',
    // Un test qui oublierait de choisir son dossier n'écrit jamais dans les données locales (.donnees).
    env: { RUNAX_DATA_DIR: join(tmpdir(), `runax-tests-${process.pid}`) },
    setupFiles: ['tests/dossier-par-fichier.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
