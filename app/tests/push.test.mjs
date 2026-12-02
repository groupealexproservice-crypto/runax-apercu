// Notifications push : chiffrement (déchiffré ici comme le ferait le téléphone), jeton VAPID vérifié,
// abonnements, catégories, adresse refusée, abonnement expiré, rappel de la séance du jour.
// Le service d'envoi est un faux serveur local : aucune notification réelle n'est envoyée.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createECDH, createHmac, createDecipheriv, createPublicKey, verify, randomBytes } from 'node:crypto';
import { creerApp } from '../server/app.mjs';
import { chiffrerCharge, jetonVapid, adresseAutorisee } from '../server/push.mjs';

const vapid = createECDH('prime256v1'); vapid.generateKeys();
const PUB = vapid.getPublicKey().toString('base64url');
const PRIV = Buffer.concat([Buffer.alloc(32 - vapid.getPrivateKey().length), vapid.getPrivateKey()]).toString('base64url');

/** Déchiffrement aes128gcm côté « téléphone » (RFC 8291), pour vérifier le chiffrement du serveur. */
function dechiffrer(corps, ua, auth) {
  const sel = corps.subarray(0, 16), idlen = corps[20], cleAs = corps.subarray(21, 21 + idlen), chiffre = corps.subarray(21 + idlen);
  const hmac = (k, d) => createHmac('sha256', k).update(d).digest();
  const partage = ua.computeSecret(cleAs);
  const ikm = hmac(hmac(auth, partage), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), cleAs, Buffer.from([1])])).subarray(0, 32);
  const prk = hmac(sel, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const d = createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(chiffre.subarray(chiffre.length - 16));
  const clair = Buffer.concat([d.update(chiffre.subarray(0, chiffre.length - 16)), d.final()]);
  assert.equal(clair[clair.length - 1], 2, 'délimiteur du dernier enregistrement');
  return clair.subarray(0, clair.length - 1).toString('utf8');
}
function verifierVapid(entete, audience) {
  const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(entete);
  assert.equal(k, PUB);
  const [e, c, s] = t.split('.');
  const pub = Buffer.from(k, 'base64url');
  const cle = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(verify('sha256', Buffer.from(`${e}.${c}`), { key: cle, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'signature ES256 valide');
  const charge = JSON.parse(Buffer.from(c, 'base64url').toString());
  assert.equal(charge.aud, audience);
  assert.equal(charge.sub, 'mailto:equipe@exemple.test');
  assert.ok(charge.exp * 1000 > Date.now() && charge.exp * 1000 <= Date.now() + 24 * 3600e3);
}

let app, base, dossier, maintenant, faux, origineFaux, recus = [], reponseFaux = 201;
before(async () => {
  faux = http.createServer((req, res) => {
    const morceaux = []; req.on('data', (m) => morceaux.push(m));
    req.on('end', () => { recus.push({ chemin: req.url, entetes: req.headers, corps: Buffer.concat(morceaux) }); res.writeHead(reponseFaux); res.end(); });
  });
  await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
  origineFaux = `http://127.0.0.1:${faux.address().port}`;
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-push-'));
  maintenant = Date.parse('2026-12-03T12:00:00Z'); // 7 h à Montréal
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACHS: 'coach-push@exemple.test', RUNAX_ADMINS: 'equipe-push@exemple.test',
    RUNAX_VAPID_PUBLIQUE: PUB, RUNAX_VAPID_PRIVEE: PRIV, RUNAX_VAPID_CONTACT: 'mailto:equipe@exemple.test', RUNAX_PUSH_ORIGINES_ESSAI: origineFaux },
  journal: { log: () => {}, error: () => {} }, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); faux.closeAllConnections(); faux.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}
async function compte(nom, courriel) { const c = client(); await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true }); return c; }
function appareil(chemin = `/push/${randomBytes(6).toString('hex')}`) {
  const ua = createECDH('prime256v1'); ua.generateKeys();
  const auth = randomBytes(16);
  return { ua, auth, abonnement: { endpoint: origineFaux + chemin, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } } };
}
const attendre = async (n) => { for (let i = 0; i < 50 && recus.length < n; i++) await new Promise((ok) => setTimeout(ok, 20)); };

test('chiffrement aes128gcm déchiffrable par l’appareil ; jeton VAPID signé ; adresses autorisées', () => {
  const a = appareil();
  const corps = chiffrerCharge(a.abonnement.keys, '{"texte":"Bonjour"}');
  assert.equal(corps.readUInt32BE(16), 4096);
  assert.equal(dechiffrer(corps, a.ua, a.auth), '{"texte":"Bonjour"}');
  assert.equal(corps.includes(Buffer.from('Bonjour')), false, 'texte illisible pour le service d’envoi');
  const cles = { publique: Buffer.from(PUB, 'base64url'), privee: Buffer.from(PRIV, 'base64url'), contact: 'mailto:equipe@exemple.test' };
  verifierVapid(`vapid t=${jetonVapid(cles, 'https://fcm.googleapis.com')}, k=${PUB}`, 'https://fcm.googleapis.com');
  assert.ok(adresseAutorisee('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(adresseAutorisee('https://web.push.apple.com/QGx'));
  assert.ok(adresseAutorisee('https://updates.push.services.mozilla.com/wpush/v2/x'));
  for (const mauvaise of ['http://fcm.googleapis.com/x', 'https://exemple.com/x', 'https://fcm.googleapis.com.exemple.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com:8443/x', 'file:///etc/passwd']) assert.equal(adresseAutorisee(mauvaise), false, mauvaise);
});

test('abonnement, notification d’un message chiffrée pour l’appareil, catégories, essai, expiration', async () => {
  const athlete = await compte('Push Athlète', 'push-athlete@exemple.test');
  const autre = await compte('Push Ami', 'push-ami@exemple.test');
  assert.deepEqual((await athlete.get('/api/push/config')).corps.clePublique, PUB);
  assert.equal((await athlete.post('/api/push/abonnements', { endpoint: 'https://exemple.com/x', keys: appareil().abonnement.keys })).statut, 400, 'service inconnu refusé');
  assert.equal((await athlete.post('/api/push/abonnements', { endpoint: `${origineFaux}/x`, keys: { p256dh: 'abc', auth: 'abc' } })).statut, 400);
  const tel = appareil('/push/telephone');
  assert.equal((await athlete.post('/api/push/abonnements', { ...tel.abonnement, appareil: 'Android' })).statut, 201);
  // Essai.
  recus = [];
  assert.equal((await athlete.post('/api/push/essai')).statut, 200);
  assert.equal(recus.length, 1);
  assert.equal(recus[0].chemin, '/push/telephone');
  assert.equal(recus[0].entetes['content-encoding'], 'aes128gcm');
  verifierVapid(recus[0].entetes.authorization, origineFaux);
  assert.match(JSON.parse(dechiffrer(recus[0].corps, tel.ua, tel.auth)).texte, /Notification d’essai/);
  // Message privé : la notification part sur le téléphone, sans le contenu du message.
  await athlete.req('PUT', '/api/profil', { profil: { messages: 'membres' } });
  const ida = (await athlete.get('/api/moi')).corps.id;
  recus = [];
  assert.equal((await autre.post('/api/conversations', { destinataire: ida, texte: 'Secret de test : on court à 7 h' })).statut < 300, true);
  await attendre(1);
  assert.equal(recus.length, 1);
  const n = JSON.parse(dechiffrer(recus[0].corps, tel.ua, tel.auth));
  assert.equal(n.tag, 'message');
  assert.equal(n.texte.includes('Secret de test'), false, 'le contenu du message ne part pas');
  // Catégorie désactivée : plus rien.
  await athlete.put('/api/profil', { profil: { push: { messages: false } } });
  recus = [];
  await autre.post('/api/conversations', { destinataire: ida, texte: 'Deuxième message' });
  await new Promise((ok) => setTimeout(ok, 150));
  assert.equal(recus.length, 0);
  assert.equal((await athlete.get('/api/push/abonnements')).corps.preferences.messages, false);
  // Abonnement expiré chez le service (410) : supprimé.
  reponseFaux = 410;
  assert.equal((await athlete.post('/api/push/essai')).statut, 409);
  reponseFaux = 201;
  assert.equal((await athlete.get('/api/push/abonnements')).corps.appareils.length, 0);
});

test('rappel de la séance du jour : à l’heure choisie, une fois par jour, jamais après une douleur signalée', async () => {
  maintenant = Date.parse('2026-12-03T12:00:00Z'); // jeudi 3 décembre, 7 h 00 à Montréal
  const c = await compte('Push Rappel', 'push-rappel@exemple.test');
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const q = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-03', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };
  const cree = await c.post('/api/plan', { questionnaire: q, cle: `p-${crypto.randomUUID()}` });
  assert.equal(cree.statut, 201, JSON.stringify(cree.corps));
  const tel = appareil('/push/rappel');
  await c.post('/api/push/abonnements', tel.abonnement);
  recus = [];
  assert.equal(await app.h.envoyerRappels(), 0, 'avant 7 h 30 : rien');
  maintenant = Date.parse('2026-12-03T12:31:00Z');
  assert.equal(await app.h.envoyerRappels(), 1);
  const n = JSON.parse(dechiffrer(recus.at(-1).corps, tel.ua, tel.auth));
  assert.equal(n.tag, 'rappel');
  assert.match(n.texte, /^Séance du jour : .+ · \d+ min\.$/);
  assert.match(n.lien, /^#\/entrainement\/seance\//);
  assert.equal(await app.h.envoyerRappels(), 0, 'une seule fois par jour');
  // Jour suivant (vendredi, repos) : pas de séance, pas de rappel.
  maintenant = Date.parse('2026-12-04T13:00:00Z');
  assert.equal(await app.h.envoyerRappels(), 0);
  // Douleur signalée (posée par le serveur lors d'un bilan ou d'un message à l'assistant) : aucune incitation à l'effort.
  app.base.run("UPDATE utilisateurs SET profil = json_set(profil, '$.effortSuspendu', json('true')) WHERE courriel = ?", 'push-rappel@exemple.test');
  maintenant = Date.parse('2026-12-06T13:00:00Z');
  assert.equal(await app.h.envoyerRappels(), 0);
});
