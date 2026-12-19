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
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
