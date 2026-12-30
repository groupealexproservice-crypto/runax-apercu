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
    setupFiles: ['tests/isolement-vitest.ts'],
  },
});
