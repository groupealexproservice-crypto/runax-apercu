// Lot A de la revue de sécurité : garde de démarrage, en-têtes partout, lien de vérification à usage unique,
// sauvegarde cohérente et restauration vérifiée, .gitignore. Comptes fictifs ; aucun secret réel.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireConfig } from '../server/config.mjs';
import { creerApp } from '../server/app.mjs';
import { sauvegarder, verifierSauvegarde } from '../server/sauvegarde.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = { RUNAX_DONNEES: '/tmp/x' };
const REEL = { RUNAX_COURRIEL_MODE: 'resend', RESEND_API_KEY: 'cle-fictive-test', RUNAX_COURRIEL_EXPEDITEUR: 'BENEX ATHLETIC <contact@exemple.test>' };

test('garde de démarrage : origine https sans cookie Secure ou sans courriel réel → refus', () => {
  assert.throws(() => lireConfig({ ...ENV, RUNAX_ORIGINE: 'https://app.exemple.test', ...REEL }), /COOKIE_SECURE/);
  assert.throws(() => lireConfig({ ...ENV, RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_COOKIE_SECURE: '1' }), /COURRIEL_MODE=resend/);
  assert.throws(() => lireConfig({ ...ENV, RUNAX_ENV: 'production', RUNAX_COOKIE_SECURE: '1' }), /resend/);
  assert.throws(() => lireConfig({ ...ENV, RUNAX_ENV: 'production', ...REEL }), /COOKIE_SECURE/);
});
test('garde de démarrage : seule la variable réservée aux tests la désactive', () => {
  assert.equal(lireConfig({ ...ENV, RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_SANS_GARDE_DEMARRAGE: '1' }).courriel.mode, 'console');
  assert.throws(() => lireConfig({ ...ENV, RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_SANS_GARDE_DEMARRAGE: '0' }));
});
test('garde de démarrage : réglages complets acceptés ; développement local inchangé', () => {
  assert.equal(lireConfig({ ...ENV, RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_COOKIE_SECURE: '1', ...REEL }).cookieSecurise, true);
  assert.equal(lireConfig({ ...ENV }).courriel.mode, 'console');
  assert.equal(lireConfig({ ...ENV, RUNAX_ORIGINE: 'http://localhost:8080' }).courriel.mode, 'console');
});

let app, base, dossier, courriels = [];
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-seca-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COOKIE_SECURE: '1' }, journal: { log: (m) => courriels.push(String(m)), error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

const ENTETES_REQUIS = ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security'];
test('en-têtes de sécurité complets sur l’API (succès et erreur), les fichiers et les redirections', async () => {
  const reponses = [
    await fetch(`${base}/api/config`),
    await fetch(`${base}/api/moi`, { headers: { 'X-Runax': '1' } }),
    await fetch(`${base}/api/inexistant`),
    await fetch(`${base}/`),
    await fetch(`${base}/api/compte/verifier?jeton=inconnu`, { redirect: 'manual' }),
  ];
  for (const r of reponses) for (const e of ENTETES_REQUIS) assert.ok(r.headers.get(e), `${e} absent (${r.url}, ${r.status})`);
  assert.equal(reponses[4].status, 302);
  assert.equal(reponses[4].headers.get('referrer-policy'), 'no-referrer');
  const csp = reponses[0].headers.get('content-security-policy');
  assert.match(csp, /style-src-elem 'self'/);
  assert.match(csp, /style-src-attr 'unsafe-inline'/);
});

async function inscrire(courriel) {
  courriels = [];
  const r = await fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: 'Essai (test)', courriel, motDePasse: 'motdepasse1', conditions: true }) });
  assert.equal(r.status, 201);
  return { cookie: r.headers.get('set-cookie').split(';')[0] };
}
const jetons = () => [...courriels.join('\n').matchAll(/#\/compte\/verifier\/([\w-]+)/g)].map((m) => m[1]);
const verifier = (j) => fetch(`${base}/api/compte/verifier`, {
  method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: j }),
}).then(async (r) => ({ statut: r.status, corps: await r.json().catch(() => null) }));

test('vérification du courriel : fragment dans le courriel ; nouveau lien invalide l’ancien ; usage unique', async () => {
  const s = await inscrire('verif-a@exemple.test');
  const [premier] = jetons();
  assert.ok(premier, 'lien en fragment (#/compte/verifier/…)');
  assert.equal(courriels.join('\n').includes('/api/compte/verifier?jeton='), false, 'pas de jeton en query');
  courriels = [];
  const renvoi = await fetch(`${base}/api/compte/renvoyer-verification`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json', Cookie: s.cookie }, body: '{}' });
  assert.equal(renvoi.status, 200);
  const [second] = jetons();
  assert.ok(second && second !== premier);
  assert.equal((await verifier(premier)).statut, 400, 'l’ancien lien ne marche plus');
  assert.equal((await verifier(second)).statut, 200);
  assert.equal((await verifier(second)).statut, 400, 'usage unique');
  // Ancien GET ?jeton= : redirection sans consommer (jeton hors journal utile).
  const getAncien = await fetch(`${base}/api/compte/verifier?jeton=${second}`, { redirect: 'manual' });
  assert.equal(getAncien.status, 302);
  assert.match(getAncien.headers.get('location'), /lien-invalide/);
});

test('sauvegarde cohérente puis restauration vérifiée (base et photos), sans toucher à la source', async () => {
  const dest = mkdtempSync(path.join(tmpdir(), 'runax-sauv-'));
  const vide = path.join(dest, 'copie');
  mkdirSync(path.join(dossier, 'photos'), { recursive: true });
  writeFileSync(path.join(dossier, 'photos', 'p1.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  const r = sauvegarder(dossier, vide);
  assert.equal(r.ok, true); assert.equal(r.integrite, 'ok'); assert.ok(r.utilisateurs >= 1); assert.equal(r.photos, 1);
  assert.deepEqual(verifierSauvegarde(vide), r);
  assert.throws(() => sauvegarder(dossier, vide), /déjà une sauvegarde/);
  rmSync(dest, { recursive: true, force: true });
});

test('.gitignore : variantes .env, clés et copies de base ignorées (sauf .env.exemple)', () => {
  const g = readFileSync(path.join(RACINE, '.gitignore'), 'utf8').split('\n');
  for (const motif of ['.env', '.env.*', '!.env.exemple', '*.pem', '*.key', '*.sqlite', '*.sqlite-*']) assert.ok(g.includes(motif), motif);
});

test('production : origine, données, garde et SKU vérifiés', () => {
  const prod = { ...REEL, NODE_ENV: 'production', RUNAX_COOKIE_SECURE: '1', RUNAX_DONNEES: '/data', RUNAX_ORIGINE: 'https://app.exemple.test' };
  assert.doesNotThrow(() => lireConfig(prod));
  for (const erreur of [{ RUNAX_ORIGINE: 'http://app.exemple.test' }, { RUNAX_SANS_GARDE_DEMARRAGE: '1' }, { RUNAX_DONNEES: '' }, { RUNAX_SKU_COACHING_PLAN: 'a', BENEX_SKU_COACHING_35: 'a' }]) {
    assert.throws(() => lireConfig({ ...prod, ...erreur }));
  }
});
