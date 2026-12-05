// Lot C de la revue de sécurité : cookie à préfixe __Host- sous HTTPS (avec lecture de l'ancien nom pendant la
// transition) et matrice d'autorisation automatisée : toute route de l'API, sauf une liste publique explicite et
// justifiée, refuse une requête sans session (401), quelle que soit la méthode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';

const dossiers = []; const apps = [];
async function demarrer(extra = {}) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-secc-')); dossiers.push(dossier);
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SHOPIFY_WEBHOOK_SECRET: 'secret-de-test', RUNAX_CHRONO_JETON: 'jeton-de-test', ...extra }, journal: { log: () => {}, error: () => {} } });
  apps.push(app);
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  return { app, base: `http://127.0.0.1:${app.serveur.address().port}` };
}
after(() => { for (const a of apps) { a.serveur.closeAllConnections?.(); a.serveur.close(); } for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

test('cookie __Host- sous HTTPS : posé avec Secure, Path=/, sans Domain ; lu ; ancien nom accepté ; effacé aux deux noms', async () => {
  const { base } = await demarrer({ RUNAX_COOKIE_SECURE: '1' });
  const ins = await fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: 'Cookie (test)', courriel: 'hote@exemple.test', motDePasse: 'motdepasse1', conditions: true }) });
  const sc = ins.headers.get('set-cookie');
  assert.match(sc, /^__Host-runax_session=/);
  for (const a of ['Secure', 'Path=/', 'HttpOnly', 'SameSite=Lax']) assert.ok(sc.includes(a), a);
  assert.ok(!/Domain=/i.test(sc), 'jamais de Domain avec __Host-');
  const jeton = sc.split(';')[0].split('=')[1];
  const moi = (cookie) => fetch(`${base}/api/moi`, { headers: { 'X-Runax': '1', Cookie: cookie } }).then((r) => r.status);
  assert.equal(await moi(`__Host-runax_session=${jeton}`), 200);
  assert.equal(await moi(`runax_session=${jeton}`), 200, 'ancien nom encore lu (transition)');
  const sortie = await fetch(`${base}/api/deconnexion`, { method: 'POST', headers: { 'X-Runax': '1', Cookie: `__Host-runax_session=${jeton}` } });
  const efface = sortie.headers.get('set-cookie');
  assert.ok(efface.includes('__Host-runax_session=;') && efface.includes('runax_session=;'), efface);
  assert.equal(await moi(`__Host-runax_session=${jeton}`), 401, 'session fermée');
});

test('hors HTTPS (développement) : le nom du cookie reste « runax_session »', async () => {
  const { base } = await demarrer();
  const ins = await fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: 'Cookie (test)', courriel: 'dev@exemple.test', motDePasse: 'motdepasse1', conditions: true }) });
  assert.match(ins.headers.get('set-cookie'), /^runax_session=/);
});

// Routes publiques voulues, avec la raison. Toute autre route doit exiger une session.
const PUBLIQUES = {
  'GET /api/config': 'configuration publique de l’application (sans secret)',
  'POST /api/inscription': 'création de compte', 'POST /api/connexion': 'connexion',
  'POST /api/mot-de-passe-oublie': 'demande de lien (réponse identique)', 'POST /api/reinitialiser': 'réinitialisation par lien à usage unique', 'POST /api/deconnexion': 'idempotent, sans effet sans session',
  'GET /api/calendrier/:jeton': 'agenda .ics par jeton secret révocable', 'GET /api/p/:jeton': 'profil partagé par lien révocable', 'GET /api/a/:jeton': 'sortie partagée par lien secret, expirant, révocable, vue réduite et masquée',
  'GET /api/direct/public/:jeton': 'suivi en direct par jeton secret', 'GET /api/competitions/:id/direct': 'direct public d’une compétition ouverte (404 en préparation)',
  'GET /api/boutique': 'catalogue public de la boutique', 'POST /api/boutique/panier': 'création de panier Shopify (aucun compte requis)',
  'GET /api/compte/verifier': 'ancien lien ?jeton= : redirection vers lien invalide (jeton hors query)',
  'POST /api/compte/verifier': 'confirmation du courriel par jeton (corps JSON, lien en fragment)',
  'GET /api/moi': 'répond « non connecté » avec ?optionnel (401 sinon)',
  'POST /api/webhooks/shopify': 'signature HMAC obligatoire', 'GET /api/connexions/:id/retour': 'retour OAuth : état à usage unique',
};
const PREFIXES_PUBLICS = [/^GET \/api\/agenda\//, /^GET \/api\/profil-public\//, /^(GET|POST) \/api\/partenaires\//, /^(GET|POST) \/api\/chrono/, /^GET \/api\/direct\/[^/]+$/, /^GET \/api\/evenements\/public/];

test('matrice d’autorisation : toute route hors liste publique refuse une requête sans session', async () => {
  const { app, base } = await demarrer();
  const routes = app.routes();
  assert.ok(routes.length > 100, `routes énumérées : ${routes.length}`);
  const ouvertes = [];
  for (const { methode, motif } of routes) {
    const cle = `${methode} ${motif}`;
    if (PUBLIQUES[cle] || PREFIXES_PUBLICS.some((re) => re.test(cle))) continue;
    const chemin = motif.replace(/:(\w+)/g, 'x');
    const r = await fetch(base + chemin, { method: methode, headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: methode === 'GET' ? undefined : '{}', redirect: 'manual' });
    if (r.status !== 401) ouvertes.push(`${cle} → ${r.status}`);
  }
  assert.deepEqual(ouvertes, [], 'routes qui ne répondent pas 401 sans session (à justifier ou à protéger)');
});
