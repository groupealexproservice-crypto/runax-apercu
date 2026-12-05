// Inscription qui ne révèle pas l'existence d'une adresse (mode RUNAX_INSCRIPTION_DISCRETE=1) : même statut, même corps,
// aucun cookie, courriel d'information à l'adresse existante (mode console : rien n'est envoyé). Mode par défaut inchangé.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';

const instances = [];
async function inst(env) { const s = await demarrerApp(env, { journal: { log: (m) => (s.courriels ||= []).push(String(m)), error: () => {} } }); instances.push(s); return s; }
after(() => instances.forEach((s) => s.fermer()));
const corps = (courriel) => ({ nom: 'Test Discret', courriel, motDePasse: 'Mot-de-passe-9x', conditions: true });

test('mode discret : adresse libre et adresse prise donnent la même réponse, sans session', async () => {
  const S = await inst({ RUNAX_INSCRIPTION_DISCRETE: '1' });
  const nouveau = await S.client().post('/api/inscription', corps('nouveau@exemple.test'));
  const pris = await S.client().post('/api/inscription', corps('nouveau@exemple.test'));
  assert.equal(nouveau.statut, 201); assert.equal(pris.statut, 201);
  assert.deepEqual(pris.corps, nouveau.corps);
  assert.deepEqual(nouveau.corps, { ok: true, verificationRequise: true });
  assert.equal(nouveau.entetes.get('set-cookie'), null); assert.equal(pris.entetes.get('set-cookie'), null);
  assert.equal(S.app.base.get('SELECT COUNT(*) n FROM utilisateurs WHERE courriel = ?', 'nouveau@exemple.test').n, 1, 'aucun doublon');
  assert.ok(S.courriels.some((m) => m.includes('Confirme ton courriel')), 'vérification envoyée (console)');
  assert.ok(S.courriels.some((m) => m.includes('Tentative d’inscription')), 'avis envoyé à l’adresse existante (console)');
  const c = S.client();
  assert.equal((await c.post('/api/connexion', { courriel: 'nouveau@exemple.test', motDePasse: 'Mot-de-passe-9x' })).statut, 200, 'connexion ensuite');
});

test('mode discret : le mot de passe de la tentative sur une adresse prise n’est jamais appliqué', async () => {
  const S = await inst({ RUNAX_INSCRIPTION_DISCRETE: '1' });
  await S.client().post('/api/inscription', corps('victime@exemple.test'));
  await S.client().post('/api/inscription', { ...corps('victime@exemple.test'), motDePasse: 'Pirate-mot-de-passe-1' });
  assert.equal((await S.client().post('/api/connexion', { courriel: 'victime@exemple.test', motDePasse: 'Pirate-mot-de-passe-1' })).statut, 401);
  assert.equal((await S.client().post('/api/connexion', { courriel: 'victime@exemple.test', motDePasse: 'Mot-de-passe-9x' })).statut, 200);
});

test('mode discret : les erreurs de forme restent signalées, le quota par IP s’applique aux deux cas', async () => {
  const S = await inst({ RUNAX_INSCRIPTION_DISCRETE: '1', RUNAX_LIMITE_INSCRIPTIONS_HEURE: '5' });
  assert.equal((await S.client().post('/api/inscription', { ...corps('forme@exemple.test'), motDePasse: 'court' })).statut, 400);
  const codes = [];
  for (let i = 0; i < 8; i++) codes.push((await S.client().post('/api/inscription', corps('quota@exemple.test'))).statut);
  assert.deepEqual(codes.slice(0, 5), [201, 201, 201, 201, 201]); assert.ok(codes.includes(429), codes.join());
});

test('mode par défaut inchangé : adresse prise → 409, session ouverte à la création', async () => {
  const S = await inst({});
  const a = await S.client().post('/api/inscription', corps('defaut@exemple.test'));
  assert.equal(a.statut, 201); assert.ok(a.entetes.get('set-cookie'));
  assert.equal((await S.client().post('/api/inscription', corps('defaut@exemple.test'))).statut, 409);
});
