// Lot B de la revue de sécurité : sessions à expiration absolue et à inactivité courte, attributs du cookie,
// mots de passe trop courants refusés, adresses déjà prises comptées dans le quota d'inscriptions.
// Comptes fictifs ; l'horloge est simulée en vieillissant les lignes de la base de test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp, SESSION_ABSOLUE_MS, SESSION_INACTIVITE_MS } from '../server/app.mjs';
import { motDePasseTropCommun } from '../server/routes-compte.mjs';

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-secb-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COOKIE_SECURE: '1', RUNAX_LIMITE_INSCRIPTIONS_HEURE: '14' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

const post = (chemin, corps, cookie) => fetch(base + chemin, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(corps) });
const moi = (cookie) => fetch(base + '/api/moi', { headers: { 'X-Runax': '1', Cookie: cookie } });
async function inscrire(courriel, motDePasse = 'motdepasse1') {
  const r = await post('/api/inscription', { nom: 'Essai (test)', courriel, motDePasse, conditions: true });
  return { statut: r.status, setCookie: r.headers.get('set-cookie') || '', cookie: (r.headers.get('set-cookie') || '').split(';')[0], corps: await r.json() };
}

test('cookie de session : HttpOnly, SameSite=Lax, Secure, Path=/, durée = expiration absolue', async () => {
  const s = await inscrire('cookie-b@exemple.test');
  assert.equal(s.statut, 201);
  for (const attr of ['HttpOnly', 'SameSite=Lax', 'Secure', 'Path=/', `Max-Age=${SESSION_ABSOLUE_MS / 1000}`]) assert.ok(s.setCookie.includes(attr), attr + ' : ' + s.setCookie.replace(/=[\w-]{20,}/, '=…'));
});

test('session : refusée et supprimée après 14 jours sans utilisation', async () => {
  const s = await inscrire('inactive-b@exemple.test');
  assert.equal((await moi(s.cookie)).status, 200);
  app.base.run('UPDATE sessions SET vu_le = ? WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE courriel = ?)', Date.now() - SESSION_INACTIVITE_MS - 60e3, 'inactive-b@exemple.test');
  const r = await moi(s.cookie);
  assert.equal((await r.json()).connecte ?? (r.status === 401 ? false : undefined), false);
  assert.equal(app.base.get('SELECT COUNT(*) AS n FROM sessions WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE courriel = ?)', 'inactive-b@exemple.test').n, 0);
});

test('session : refusée 30 jours après son ouverture, même utilisée tous les jours', async () => {
  const s = await inscrire('absolue-b@exemple.test');
  app.base.run('UPDATE sessions SET cree_le = ?, vu_le = ? WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE courriel = ?)', Date.now() - SESSION_ABSOLUE_MS - 60e3, Date.now() - 1000, 'absolue-b@exemple.test');
  const r = await moi(s.cookie);
  assert.equal((await r.json()).connecte ?? false, false);
});

test('session récente et active : toujours valide', async () => {
  const s = await inscrire('active-b@exemple.test');
  app.base.run('UPDATE sessions SET cree_le = ?, vu_le = ? WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE courriel = ?)', Date.now() - 20 * 24 * 3600e3, Date.now() - 10 * 24 * 3600e3, 'active-b@exemple.test');
  const r = await moi(s.cookie);
  assert.equal((await r.json()).connecte, true);
});

test('mots de passe : trop courants, répétés ou identiques à l’adresse refusés ; un mot de passe ordinaire passe', async () => {
  assert.equal(motDePasseTropCommun('Password123'), true);
  assert.equal(motDePasseTropCommun('aaaaaaaaaa'), true);
  assert.equal(motDePasseTropCommun('claire.test', 'claire.test@exemple.test'), true, 'partie locale de l’adresse');
  assert.equal(motDePasseTropCommun('autre-chose-12', 'claire.test@exemple.test'), false);
  assert.equal(motDePasseTropCommun('claire.test@exemple.test', 'claire.test@exemple.test'), true);
  assert.equal(motDePasseTropCommun('motdepasse1'), false);
  const r = await inscrire('mdp-b@exemple.test', 'azerty123');
  assert.equal(r.statut, 400); assert.equal(r.corps.erreur, 'mot_de_passe_courant');
  assert.equal((await inscrire('mdp2-b@exemple.test', 'Course-du-matin-7')).statut, 201);
});

test('inscription : une adresse déjà prise compte dans le quota par IP (l’énumération n’est plus gratuite)', async () => {
  await inscrire('prise-b@exemple.test');
  const codes = [];
  for (let i = 0; i < 20; i++) codes.push((await inscrire('prise-b@exemple.test')).statut);
  assert.ok(codes.includes(409), 'les doublons sont refusés');
  assert.ok(codes.includes(429), 'puis le quota coupe : ' + codes.join(','));
});
