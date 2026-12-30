// Le banc autonome joue de vraies requêtes sur deux sockets loopback ; aucun compte ou service extérieur.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

test('recette Railway : inclut le banc HTTP privé dans la qualité sans modifier les workflows', () => {
  const script = fileURLToPath(new URL('../../infra/preproduction/railway/verifier-recette.mjs', import.meta.url));
  const resultat = spawnSync(process.execPath, ['--test', '--test-reporter=tap', script], {
    encoding: 'utf8',
    timeout: 30_000,
  });
  expect(resultat.error).toBeUndefined();
  expect(resultat.status, resultat.stdout + resultat.stderr).toBe(0);
  expect(resultat.stdout).toMatch(/^# pass 27$/m);
  expect(resultat.stdout).toMatch(/^# fail 0$/m);
}, 45_000);
