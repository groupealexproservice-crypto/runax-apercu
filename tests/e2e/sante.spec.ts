import { expect, test } from '@playwright/test';

/** Route de santé pour la surveillance de l'hébergeur (lib/serveur/sante.ts) : sur le serveur construit, stockage réel. */
test('la route de santé répond « ok », sans donnée et sans mise en cache', async ({ request }) => {
  const reponse = await request.get('/api/sante');

  expect(reponse.status()).toBe(200);
  expect(reponse.headers()['cache-control']).toBe('no-store');
  expect(reponse.headers()['content-type']).toContain('application/json');
  const corps = await reponse.json();
  expect(corps.etat).toBe('ok');
  expect(corps.commit === null || /^[0-9a-f]{40}$/.test(corps.commit)).toBe(true);
  expect(Object.keys(corps).sort()).toEqual(['commit', 'etat']);
  // Plus longtemps que le répartiteur ne garde les siennes (tests/unit/connexions-inactives.test.ts).
  expect(reponse.headers()['keep-alive']).toBe('timeout=100');
});
