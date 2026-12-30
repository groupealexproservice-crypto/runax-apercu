import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    include: ['unit', 'securite', 'recette', 'performance'].map((serie) => `tests/${serie}/**/*.test.ts`),
    environment: 'node',
    // Un test qui oublierait de choisir son dossier n'écrit jamais dans les données locales (.donnees).
    env: { RUNAX_DATA_DIR: join(tmpdir(), `runax-tests-${process.pid}`) },
    setupFiles: ['tests/dossier-par-fichier.ts'],
  },
});
