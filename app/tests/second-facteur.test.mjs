import test from 'node:test';
import assert from 'node:assert/strict';
import { Secret, TOTP } from 'otpauth';
import { demarrerApp } from './aides-social.mjs';
import { lireConfig } from '../server/config.mjs';
import { facteurs } from '../server/second-facteur.mjs';

test('équipe : adresse confirmée et TOTP à usage unique avant ouverture de session', async t => {
  const secret = new Secret({ size: 20 });
  const courriel = 'equipe@exemple.test';
  const s = await demarrerApp({ RUNAX_ADMINS: courriel, BENEX_TOTP_JSON: JSON.stringify({ [courriel]: secret.base32 }) });
  t.after(s.fermer);
  const c = s.client();
  const compte = { courriel, motDePasse: 'Exemple-pour-test-019!' };
  assert.equal((await c.post('/api/inscription', { ...compte, nom: 'Équipe', conditions: true })).corps.verificationRequise, true);
  assert.equal((await c.get('/api/moi')).statut, 401);
  assert.equal((await c.post('/api/connexion', compte)).statut, 403);
  s.app.base.run('UPDATE utilisateurs SET courriel_verifie = 1 WHERE courriel = ?', courriel);
  assert.equal((await c.post('/api/connexion', compte)).statut, 401);
  const code = new TOTP({ secret }).generate();
  assert.equal((await c.post('/api/connexion', { ...compte, code })).statut, 200);
  assert.equal((await c.get('/api/moi')).corps.role, 'admin');
  assert.equal((await s.client().post('/api/connexion', { ...compte, code })).statut, 401);
  assert.ok(!JSON.stringify((await c.get('/api/config')).corps).includes(secret.base32));
  s.app.base.run('DELETE FROM sessions_mfa');
  assert.equal((await c.get('/api/moi')).statut, 401);
});

test('production : pas de rôle élevé sans TOTP, boutique désactivée et courriel obligatoire', async t => {
  const env = { NODE_ENV: 'production', RUNAX_DONNEES: '/data', RUNAX_COOKIE_SECURE: '1', RUNAX_ORIGINE: 'https://exemple.test',
    RUNAX_COURRIEL_MODE: 'resend', RESEND_API_KEY: 'factice', RUNAX_COURRIEL_EXPEDITEUR: 'test@exemple.test', BENEX_BOUTIQUE_TEST: '1' };
  assert.throws(() => lireConfig({ ...env, RUNAX_COACHS: 'coach@exemple.test' }), /second facteur/);
  const cle = new Secret({ size: 20 }).base32;
  assert.throws(() => facteurs({ BENEX_TOTP_JSON: JSON.stringify({ 'a@exemple.test': cle, 'b@exemple.test': cle }) }));
  assert.equal(lireConfig(env).boutiqueActive, false);
  assert.equal(lireConfig(env).inscriptionDiscrete, true);
  const s = await demarrerApp();
  t.after(s.fermer);
  assert.equal((await s.client().get('/api/boutique')).statut, 404);
});
