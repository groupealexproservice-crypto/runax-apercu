// Comptes : limites anti-abus par adresse IP (inscription, connexion, mot de passe oublié),
// en-tête HSTS derrière HTTPS, et mémoire bornée du limiteur. Comptes de test fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { creerLimiteur } from '../server/securite.mjs';

const apps = [];
async function demarrer(env) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-limites-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', ...env }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  apps.push({ app, dossier });
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  const post = async (chemin, corps, entetes = {}) => {
    const r = await fetch(base + chemin, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...entetes }, body: JSON.stringify(corps) });
    return { statut: r.status, corps: await r.json(), entetes: r.headers };
  };
  return { base, post };
}
after(() => { for (const { app, dossier } of apps) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

let s;
before(async () => { s = await demarrer({ RUNAX_LIMITE_INSCRIPTIONS_HEURE: '3', RUNAX_LIMITE_ECHECS_IP: '4', RUNAX_LIMITE_OUBLIS_HEURE: '2' }); });

test('inscription : au-delà de la limite par adresse IP, refus 429 sans créer de compte', async () => {
  for (let i = 1; i <= 3; i++) assert.equal((await s.post('/api/inscription', { nom: `Membre ${i}`, courriel: `m${i}@exemple.test`, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  const r = await s.post('/api/inscription', { nom: 'Membre 4', courriel: 'm4@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 429);
  assert.equal(r.corps.erreur, 'trop_de_demandes');
  // Le compte refusé n'existe pas : la connexion échoue normalement.
  assert.equal((await s.post('/api/connexion', { courriel: 'm4@exemple.test', motDePasse: 'motdepasse1' })).statut, 401);
});

test('connexion : les échecs sur des courriels différents sont aussi limités par adresse IP', async () => {
  // Un échec a déjà été compté au test précédent (m4) : 3 de plus atteignent la limite de 4.
  for (const c of ['x1@exemple.test', 'x2@exemple.test', 'x3@exemple.test']) assert.equal((await s.post('/api/connexion', { courriel: c, motDePasse: 'mauvais-mdp' })).statut, 401);
  // Même avec le bon mot de passe d'un autre compte, l'adresse IP est bloquée pour 15 minutes.
  assert.equal((await s.post('/api/connexion', { courriel: 'm1@exemple.test', motDePasse: 'motdepasse1' })).statut, 429);
});

test('mot de passe oublié : limité par adresse IP, réponse identique que le compte existe ou non', async () => {
  const a = await s.post('/api/mot-de-passe-oublie', { courriel: 'm1@exemple.test' });
  const b = await s.post('/api/mot-de-passe-oublie', { courriel: 'inconnu@exemple.test' });
  assert.equal(a.statut, 200); assert.equal(b.statut, 200);
  assert.equal(a.corps.message, b.corps.message);
  assert.equal((await s.post('/api/mot-de-passe-oublie', { courriel: 'm2@exemple.test' })).statut, 429);
});

test('HSTS : présent derrière HTTPS (RUNAX_COOKIE_SECURE=1), absent en local', async () => {
  const local = await fetch(`${s.base}/`);
  assert.equal(local.headers.get('strict-transport-security'), null);
  const https = await demarrer({ RUNAX_COOKIE_SECURE: '1' });
  const r = await fetch(`${https.base}/`);
  assert.match(r.headers.get('strict-transport-security') || '', /max-age=31536000/);
});

test('limiteur : fenêtre glissante et mémoire bornée', () => {
  let t = 0;
  const l = creerLimiteur({ fenetreMs: 1000, max: 2, horloge: () => t, cles: 50 });
  l.noter('a'); l.noter('a');
  assert.equal(l.depasse('a'), true);
  t = 1001;
  assert.equal(l.depasse('a'), false, 'les essais sortent de la fenêtre');
  for (let i = 0; i < 200; i++) l.noter(`cle-${i}`);
  assert.ok(l.taille() <= 50, `taille ${l.taille()}`);
});
