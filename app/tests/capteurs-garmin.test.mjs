// Lot G4 : décodage de la FC Bluetooth (profil standard 0x180D) et intégration Garmin préparée mais
// désactivée par défaut, vérifiée contre un faux serveur Garmin local (aucun vrai compte, aucun secret réel).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { lireMesureFc, hexVersDataView } from '../shared/fc-ble.mjs';
import { creerApp } from '../server/app.mjs';
import { configGarmin, pairePkce, defiPkce, insererFitGarmin } from '../server/routes-garmin.mjs';
import { ecrireFit } from '../shared/fit.mjs';
import * as T from '../shared/track.mjs';
import { simuler } from './simulation-gps.mjs';

const CLE = Buffer.alloc(32, 9).toString('base64');
const nettoyer = [];
after(() => nettoyer.forEach((f) => f()));

test('FC BLE : uint8, uint16, contact, énergie et intervalles RR', () => {
  assert.deepEqual(lireMesureFc([0x00, 72]), { bpm: 72, contact: null, rr: [] });
  // uint16 little-endian : 0x00A0 = 160
  assert.equal(lireMesureFc([0x01, 0xA0, 0x00]).bpm, 160);
  // Contact géré et détecté / géré et perdu (la valeur est alors ignorée)
  assert.deepEqual(lireMesureFc([0x06, 150]), { bpm: 150, contact: true, rr: [] });
  assert.equal(lireMesureFc([0x04, 150]).bpm, null);
  assert.equal(lireMesureFc([0x04, 150]).contact, false);
  // Énergie (kJ) puis deux RR : 1024/1024 s = 1000 ms, 768/1024 s = 750 ms
  const m = lireMesureFc([0x18, 80, 0x2C, 0x01, 0x00, 0x04, 0x00, 0x03]);
  assert.equal(m.energieKj, 300);
  assert.deepEqual(m.rr, [1000, 750]);
  // Valeurs absurdes rejetées : 0 (capteur pas encore prêt) et > 250
  assert.equal(lireMesureFc([0x00, 0]).bpm, null);
  assert.equal(lireMesureFc([0x01, 0x2C, 0x01]).bpm, null);
  assert.throws(() => lireMesureFc([0x01, 0x50]));
  // Valeur hexadécimale de l'extension native
  assert.equal(lireMesureFc(hexVersDataView('16 4b 00 04')).bpm, 75);
  assert.equal(hexVersDataView('').byteLength, 0);
});

test('Garmin : PKCE S256 conforme (RFC 7636, vecteur de l’annexe B)', () => {
  assert.equal(defiPkce('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  const p = pairePkce();
  assert.ok(p.verificateur.length >= 43 && p.verificateur.length <= 128);
  assert.match(p.verificateur, /^[A-Za-z0-9._~-]+$/);
  assert.equal(p.defi, defiPkce(p.verificateur));
});

test('Garmin : désactivé par défaut, même avec des identifiants', () => {
  assert.equal(configGarmin({}, Buffer.alloc(32)).actif, false);
  assert.equal(configGarmin({ GARMIN_CLIENT_ID: 'a', GARMIN_CLIENT_SECRET: 'b' }, Buffer.alloc(32)).actif, false);
  assert.equal(configGarmin({ RUNAX_GARMIN_ACTIF: '1', GARMIN_CLIENT_ID: 'a', GARMIN_CLIENT_SECRET: 'b' }, null).actif, false, 'pas de clé de chiffrement → refusé');
  assert.equal(configGarmin({ RUNAX_GARMIN_ACTIF: '1', GARMIN_CLIENT_ID: 'a', GARMIN_CLIENT_SECRET: 'b' }, Buffer.alloc(32)).actif, true);
});

async function demarrer(env) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-garmin-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_CLE_CHIFFREMENT: CLE, ...env }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  nettoyer.push(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps), redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const t = await r.text();
    return { statut: r.status, corps: t && r.headers.get('content-type')?.includes('json') ? JSON.parse(t) : null, location: r.headers.get('location') };
  };
  await req('POST', '/api/inscription', { nom: 'Léa', courriel: `lea${Math.random()}@exemple.test`, motDePasse: 'motdepasse1', conditions: true });
  return { req, dossier };
}

test('Garmin : sans RUNAX_GARMIN_ACTIF, aucune route n’existe', async () => {
  const { req } = await demarrer({ GARMIN_CLIENT_ID: 'id', GARMIN_CLIENT_SECRET: 'secret' });
  assert.equal((await req('POST', '/api/garmin/debut', {})).statut, 404);
  assert.equal((await req('GET', '/api/garmin/retour?state=x&code=y')).statut, 404);
  const c = await req('GET', '/api/connexions');
  assert.ok(!JSON.stringify(c.corps || {}).includes('garmin'));
});

test('Garmin activé (faux serveur) : PKCE de bout en bout, jetons chiffrés, état à usage unique', async () => {
  const recu = [];
  const faux = http.createServer((rq, rs) => {
    let b = ''; rq.on('data', (m) => { b += m; });
    rq.on('end', () => {
      recu.push({ chemin: rq.url, corps: new URLSearchParams(b) });
      rs.writeHead(200, { 'Content-Type': 'application/json' });
      rs.end(JSON.stringify({ access_token: 'acces-g', refresh_token: 'rafraichir-g', expires_in: 7776000, token_type: 'bearer' }));
    });
  });
  await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
  nettoyer.push(() => { faux.closeAllConnections(); faux.close(); });
  const { req, dossier } = await demarrer({ RUNAX_GARMIN_ACTIF: '1', GARMIN_CLIENT_ID: 'id-test', GARMIN_CLIENT_SECRET: 'secret-test', RUNAX_GARMIN_BASE: `http://127.0.0.1:${faux.address().port}` });
  const d = await req('POST', '/api/garmin/debut', {});
  assert.equal(d.statut, 200);
  const url = new URL(d.corps.url);
  assert.equal(url.pathname, '/oauth2Confirm');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.ok(!d.corps.url.includes('secret-test'), 'le secret ne part jamais vers le navigateur');
  const etat = url.searchParams.get('state');
  const r = await req('GET', `/api/garmin/retour?state=${etat}&code=code-ok`);
  assert.equal(r.statut, 302);
  assert.match(r.location, /garmin-ok/);
  const echange = recu.find((x) => x.chemin === '/di-oauth2-service/oauth/token');
  assert.equal(echange.corps.get('grant_type'), 'authorization_code');
  assert.equal(defiPkce(echange.corps.get('code_verifier')), url.searchParams.get('code_challenge'), 'le vérificateur correspond au défi envoyé');
  // Rejouer le même état est refusé
  const r2 = await req('GET', `/api/garmin/retour?state=${etat}&code=code-ok`);
  assert.match(r2.location, /garmin-invalide/);
  const db = new DatabaseSync(path.join(dossier, 'runax.sqlite'));
  const ligne = db.prepare("SELECT jetons FROM connexions WHERE fournisseur = 'garmin'").get();
  assert.ok(ligne && !ligne.jetons.includes('acces-g'), 'jetons chiffrés en base');
  db.close();
  assert.equal((await req('POST', '/api/garmin/push', {})).statut, 501, 'réception non branchée avant approbation');
  assert.equal((await req('DELETE', '/api/garmin')).statut, 200);
});

test('Garmin : un FIT d’activité devient une sortie privée, sans FC sans consentement, sans doublon', async () => {
  const { req, dossier } = await demarrer({});
  const moi = await req('GET', '/api/moi');
  const sim = simuler({ graine: 5, sigmaBlanc: 0.8, sigmaLent: 3 });
  const tr = T.creerTrace('course', sim.debut);
  sim.positions.forEach((p, i) => { T.ajouterPosition(tr, p); T.ajouterFc(tr, p.t, 140 + (i % 10)); });
  T.terminer(tr, sim.fin);
  const { candidats, dernierBonT, dernierFix, ...envoi } = tr;
  const fit = ecrireFit(T.validerTrace(envoi), T.resumer(envoi));
  const { ouvrirBase } = await import('../server/db.mjs');
  const base = ouvrirBase(dossier);
  const uid = moi.corps.utilisateur?.id || moi.corps.id;
  const id = insererFitGarmin(base, uid, fit, { idExterne: 'a1', avecFc: false });
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.equal(insererFitGarmin(base, uid, fit, { idExterne: 'a1', avecFc: false }), 'deja');
  const a = base.get('SELECT visibilite, source, trace FROM activites WHERE id = ?', id);
  assert.equal(a.visibilite, 'prive');
  assert.equal(a.source, 'garmin');
  assert.deepEqual(JSON.parse(a.trace).fc, []);
});
