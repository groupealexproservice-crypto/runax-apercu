import { defineConfig } from 'vitest/config';
import postgres from './vitest.postgres.config';

// Contrôle avant que la préparation des bases de test puisse écrire quoi que ce soit.
const adresse = process.env.RUNAX_TEST_DATABASE_URL?.trim();
const url = adresse ? new URL(adresse) : null;
if (
  !url ||
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  !/^\/[a-z0-9_]+_test$/.test(url.pathname) ||
  url.search
) {
  throw new Error('Ce banc exige une base PostgreSQL locale dont le nom finit par « _test », sans paramètres.');
}

export default defineConfig({
  ...postgres,
  test: { ...postgres.test, maxWorkers: 1, include: ['tests/postgres/qa-pg-pool-300.banc.ts'] },
});
