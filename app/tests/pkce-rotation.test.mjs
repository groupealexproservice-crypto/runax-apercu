// PKCE (S256) sur le flux Google (faux service local qui VÉRIFIE le défi) ; Strava sans PKCE (non documenté) ;
// rotation de la clé de chiffrement (format v2, ancienne clé en lecture, rechiffrement atomique, à blanc par défaut).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { demarrerApp } from './aides-social.mjs';
import { chiffrer, dechiffrer, idCle, aRechiffrer } from '../server/chiffrement.mjs';
import { rechiffrerJetons } from '../server/rotation.mjs';

const CLE1 = Buffer.alloc(32, 1), CLE2 = Buffer.alloc(32, 2), CLE3 = Buffer.alloc(32, 3);
const b64 = (b) => b.toString('base64');
const fermes = [];
after(() => fermes.forEach((f) => f()));

async function fauxGoogle() {
  const etat = { defi: null, verificateursRecus: [] };
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (m) => { b += m; });
    req.on('end', () => {
      const f = new URLSearchParams(b); const json = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.url.startsWith('/google/token') && f.get('grant_type') === 'authorization_code') {
        const v = f.get('code_verifier'); etat.verificateursRecus.push(v);
        if (!v || createHash('sha256').update(v).digest('base64url') !== etat.defi) return json(400, { error: 'invalid_grant' });
        return json(200, { access_token: 'g-acces', refresh_token: 'g-refresh', expires_in: 3600, scope: 'https://www.googleapis.com/auth/calendar.freebusy' });
      }
      if (req.url.startsWith('/strava/oauth/token')) { etat.stravaCorps = b; return json(200, { access_token: 's-a', refresh_token: 's-r', expires_at: 9999999999, athlete: { firstname: 'T', lastname: 'T' } }); }
      json(404, {});
    });
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  fermes.push(() => { srv.closeAllConnections(); srv.close(); });
  return { etat, url: `http://127.0.0.1:${srv.address().port}` };
}

test('Google : l’URL porte code_challenge S256 ; le serveur envoie le code_verifier ; un faux défi échoue', async () => {
  const f = await fauxGoogle();
  const S = await demarrerApp({ RUNAX_CLE_CHIFFREMENT: b64(CLE1), GOOGLE_CLIENT_ID: 'g', GOOGLE_CLIENT_SECRET: 's', RUNAX_GOOGLE_BASE: `${f.url}/google`, STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 's', RUNAX_STRAVA_BASE: `${f.url}/strava` });
  fermes.push(S.fermer);
  const c = await S.compte('Léa (test)');
  const aller = async (id) => { const d = (await c.post(`/api/connexions/${id}/debut`)).corps; return new URL(d.url); };
  const u = await aller('google');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  const defi = u.searchParams.get('code_challenge');
  assert.match(defi, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(JSON.stringify(S.app.base.all('SELECT verificateur FROM oauth_etats')).includes('"v":'), false, 'le vérificateur n’est jamais écrit en clair');
  f.etat.defi = defi;
  const retour = await fetch(`${S.base}/api/connexions/google/retour?state=${u.searchParams.get('state')}&code=ok`, { redirect: 'manual', headers: { 'X-Runax': '1', Cookie: await cookieDe(c) } });
  assert.match(retour.headers.get('location'), /google-ok/);
  assert.equal(createHash('sha256').update(f.etat.verificateursRecus[0]).digest('base64url'), defi);
  // Faux défi côté service : l'échange est refusé, la connexion n'est pas créée.
  const u2 = await aller('google'); f.etat.defi = 'defi-different';
  const r2 = await fetch(`${S.base}/api/connexions/google/retour?state=${u2.searchParams.get('state')}&code=ok`, { redirect: 'manual', headers: { 'X-Runax': '1', Cookie: await cookieDe(c) } });
  assert.match(r2.headers.get('location'), /google-erreur/);
  // Strava : pas de PKCE (non documenté), aucun paramètre inconnu.
  const us = await aller('strava');
  assert.equal(us.searchParams.has('code_challenge'), false);
});
async function cookieDe(c) { return c.cookie?.() ?? ''; }

test('chiffrement v2 : identifiant de clé, lecture avec l’ancienne clé, v1 encore lisible, falsification refusée', () => {
  const v = chiffrer(CLE1, { a: 1 });
  assert.match(v, new RegExp(`^v2\\.${idCle(CLE1)}\\.`));
  assert.deepEqual(dechiffrer([CLE2, CLE1], v), { a: 1 }, 'ancienne clé en lecture');
  assert.throws(() => dechiffrer([CLE2], v), /introuvable/, 'clé retirée : message explicite');
  assert.equal(aRechiffrer(CLE2, v), true); assert.equal(aRechiffrer(CLE1, v), false);
  // v1 historique (sans identifiant)
  const [, kid, iv, tag, d] = v.split('.');
  assert.deepEqual(dechiffrer([CLE2, CLE1], `v1.${iv}.${tag}.${d}`), { a: 1 });
  const faux = v.split('.'); faux[4] = Buffer.from('xxxxxxxx').toString('base64');
  assert.throws(() => dechiffrer([CLE1], faux.join('.')));
});

test('rotation : à blanc par défaut, puis atomique ; une valeur illisible interrompt tout ; idempotente', async () => {
  const S = await demarrerApp(); fermes.push(S.fermer);
  const base = S.app.base;
  const membres = [];
  for (let i = 0; i < 3; i++) membres.push(await S.compte(`M${i} (test)`));
  const ins = (m, f, val) => base.run("INSERT INTO connexions (utilisateur_id, fournisseur, jetons, compte, etat, cree_le) VALUES (?, ?, ?, NULL, 'actif', 1)", m.id, f, val);
  ins(membres[0], 'strava', chiffrer(CLE1, { access: 'a0' })); ins(membres[1], 'strava', chiffrer(CLE1, { access: 'a1' })); ins(membres[2], 'google', chiffrer(CLE2, { access: 'a2' }));
  const avant = JSON.stringify(base.all('SELECT jetons FROM connexions'));
  const blanc = rechiffrerJetons(base, [CLE2, CLE1]);
  assert.deepEqual(blanc, { total: 3, rechiffrees: 2, deja: 1, illisibles: 0, appliquee: false });
  assert.equal(JSON.stringify(base.all('SELECT jetons FROM connexions')), avant, 'à blanc : rien n’est écrit');
  assert.equal(rechiffrerJetons(base, [CLE2, CLE1], { appliquer: true }).rechiffrees, 2);
  for (const l of base.all('SELECT jetons FROM connexions')) assert.equal(aRechiffrer(CLE2, l.jetons), false);
  assert.deepEqual(dechiffrer([CLE2], base.get('SELECT jetons FROM connexions WHERE utilisateur_id = ?', membres[0].id).jetons), { access: 'a0' }, 'lisible avec la seule nouvelle clé');
  assert.deepEqual(rechiffrerJetons(base, [CLE2], { appliquer: true }), { total: 3, rechiffrees: 0, deja: 3, illisibles: 0, appliquee: true }, 'idempotente');
  // Une valeur chiffrée avec une clé perdue : rien n'est appliqué.
  ins(membres[0], 'google', chiffrer(CLE3, { access: 'perdu' }));
  base.run("UPDATE connexions SET jetons = ? WHERE utilisateur_id = ? AND fournisseur = 'strava'", chiffrer(CLE1, { access: 'a0' }), membres[0].id);
  const etat = JSON.stringify(base.all('SELECT jetons FROM connexions ORDER BY utilisateur_id, fournisseur'));
  const r = rechiffrerJetons(base, [CLE2, CLE1], { appliquer: true });
  assert.equal(r.illisibles, 1); assert.equal(r.appliquee, false);
  assert.equal(JSON.stringify(base.all('SELECT jetons FROM connexions ORDER BY utilisateur_id, fournisseur')), etat, 'aucune écriture partielle');
  assert.equal(JSON.stringify(r).includes('perdu'), false, 'le bilan ne contient aucun jeton');
});
