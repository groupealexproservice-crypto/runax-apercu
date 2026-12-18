// Paiement du coaching (webhooks Shopify signés) et envoi réel des courriels,
// vérifiés contre un faux service d'envoi local. Aucun vrai paiement, aucun vrai courriel.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { signatureShopify } from '../server/routes-paiement.mjs';

const SECRET = 'secret-webhook-de-test';
let app, base, dossier, maintenant, faux, recus = [], fauxStatut = 200;

before(async () => {
  faux = http.createServer((req, res) => {
    let b = ''; req.on('data', (m) => { b += m; });
    req.on('end', () => { recus.push({ entetes: req.headers, corps: JSON.parse(b) }); res.writeHead(fauxStatut, { 'Content-Type': 'application/json' }); res.end('{"id":"faux"}'); });
  });
  await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-paiement-'));
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  app = creerApp({
    env: {
      RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACHS: 'camille@exemple.test', RUNAX_ADMINS: 'admin@exemple.test',
      BENEX_SKU_COACHING_35: 'BA35', BENEX_URL_COACHING_35: 'https://example.test/coaching',
      RUNAX_SHOPIFY_WEBHOOK_SECRET: SECRET, RUNAX_SKU_COACHING_PLAN: 'RUNAX-COACH-49', RUNAX_SKU_COACHING_1: 'RUNAX-COACH-109', RUNAX_SKU_COACHING_2: 'RUNAX-COACH-199', RUNAX_COACH_COURRIEL: 'camille@exemple.test',
      RUNAX_COURRIEL_MODE: 'resend', RESEND_API_KEY: 'cle-factice-de-test', RUNAX_COURRIEL_EXPEDITEUR: 'BENEX ATHLETIC <test@exemple.test>',
      RUNAX_RESEND_URL: `http://127.0.0.1:${faux.address().port}/emails`,
    },
    journal: { log: () => {}, error: () => {} }, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); faux.closeAllConnections(); faux.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps), redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const t = await r.text();
    return { statut: r.status, corps: t ? JSON.parse(t) : null, entetes: r.headers };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}) };
}

async function inscrire(nom, courriel, verifier = true) {
  const c = client();
  recus = [];
  const r = await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 201);
  if (verifier) {
    const jeton = recus.find((m) => m.corps.to[0] === courriel)?.corps.text.match(/#\/compte\/verifier\/([\w-]+)/)?.[1];
    assert.ok(jeton, 'courriel de confirmation reçu par le faux service (lien en fragment)');
    const v = await fetch(`${base}/api/compte/verifier`, {
      method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton }),
    });
    assert.equal(v.status, 200);
  }
  return c;
}

const commande = (id, courriel, sku, quand = '2026-12-01T15:00:00Z') => ({ id, email: courriel, processed_at: quand, line_items: [{ sku, quantity: 1 }] });
async function webhook(sujet, corps, { id = crypto.randomUUID(), secret = SECRET } = {}) {
  const brut = JSON.stringify(corps);
  const r = await fetch(`${base}/api/webhooks/shopify`, { method: 'POST', body: brut, headers: {
    'Content-Type': 'application/json', 'X-Shopify-Topic': sujet, 'X-Shopify-Webhook-Id': id, 'X-Shopify-Hmac-Sha256': signatureShopify(secret, brut) } });
  return { statut: r.status, corps: await r.json() };
}

test('courriels : envoi réel vers le prestataire configuré (faux service), clé par en-tête, échec sans blocage', async () => {
  await inscrire('Camille Coach', 'camille@exemple.test');
  const m = recus[0];
  assert.equal(m.entetes.authorization, 'Bearer cle-factice-de-test');
  assert.deepEqual(m.corps.to, ['camille@exemple.test']);
  assert.equal(m.corps.from, 'BENEX ATHLETIC <test@exemple.test>');
  assert.match(m.corps.subject, /Confirme ton courriel/);
  // Prestataire en panne : l'inscription réussit quand même, l'échec est journalisé.
  fauxStatut = 500;
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom: 'Panne Test', courriel: 'panne@exemple.test', motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  fauxStatut = 200;
});

test('paiement : signature obligatoire, activation idempotente, coach assigné, courriel de confirmation', async () => {
  const athlete = await inscrire('Paye Test', 'paye@exemple.test');
  const coach = client();
  await coach.post('/api/connexion', { courriel: 'camille@exemple.test', motDePasse: 'motdepasse1' });
  const corps = commande('5001', 'paye@exemple.test', 'RUNAX-COACH-199');
  // Mauvaise signature, ou pas de signature : refus, rien n'est activé.
  assert.equal((await webhook('orders/paid', corps, { secret: 'autre' })).statut, 401);
  const sansSig = await fetch(`${base}/api/webhooks/shopify`, { method: 'POST', body: JSON.stringify(corps), headers: { 'X-Shopify-Topic': 'orders/paid' } });
  assert.equal(sansSig.status, 401);
  assert.equal((await athlete.get('/api/plan')).corps?.coaching?.statut ?? 'gratuit', 'gratuit');
  // Webhook valide (sans l'en-tête de l'application) : suivi actif, formule Complet, coach par défaut.
  recus = [];
  const r = await webhook('orders/paid', corps, { id: 'wh-1' });
  assert.equal(r.statut, 200, JSON.stringify(r.corps));
  assert.equal(r.corps.resultat.statut, 'active');
  assert.equal(recus.length, 1);
  assert.match(recus[0].corps.subject, /suivi de coaching est actif/);
  assert.equal(recus[0].entetes['idempotency-key'], 'paiement-wh-1');
  // Rejeu du même webhook : rien de neuf.
  const bis = await webhook('orders/paid', corps, { id: 'wh-1' });
  assert.equal(bis.corps.rejoue, true);
  assert.equal(recus.length, 1);
  const ds = (await coach.get('/api/coach/dossiers')).corps;
  assert.deepEqual(ds.map((d) => d.athlete.nom), ['Paye Test']);
  const admin = await inscrire('Admin Test', 'admin@exemple.test');
  const d = (await admin.get('/api/admin/dossiers')).corps.find((x) => x.athlete.nom === 'Paye Test');
  assert.deepEqual([d.statut, d.formule, d.source], ['actif', 'complet', 'paiement']);
  assert.equal(d.fin, Date.parse('2026-12-01T15:00:00Z') + 31 * 86400e3);
  // Renouvellement avant échéance : l'échéance s'allonge d'une période.
  await webhook('orders/paid', commande('5002', 'paye@exemple.test', 'RUNAX-COACH-199', '2026-12-30T15:00:00Z'));
  const d2 = (await admin.get('/api/admin/dossiers')).corps.find((x) => x.athlete.nom === 'Paye Test');
  assert.equal(d2.fin, Date.parse('2026-12-01T15:00:00Z') + 62 * 86400e3);
  // Assigner un autre coach ne transforme pas un suivi payé en suivi de test.
  await admin.post('/api/admin/dossiers', { athlete: 'paye@exemple.test', coach: 'camille@exemple.test', statut: 'actif' });
  const d3 = (await admin.get('/api/admin/dossiers')).corps.find((x) => x.athlete.nom === 'Paye Test');
  assert.deepEqual([d3.source, d3.fin], ['paiement', d2.fin]);
});

test('paiement : échéance sans renouvellement, remboursement, produit hors coaching, compte à confirmer', async () => {
  const coach = client();
  await coach.post('/api/connexion', { courriel: 'camille@exemple.test', motDePasse: 'motdepasse1' });
  // Échéance : au-delà de la fin, le coach ne voit plus l'athlète ; le plan reste à l'athlète.
  maintenant = Date.parse('2027-02-02T16:00:00Z');
  assert.deepEqual((await coach.get('/api/coach/dossiers')).corps, []);
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  // Remboursement : fin immédiate du suivi.
  const b = await inscrire('Rembourse Test', 'rembourse@exemple.test');
  await webhook('orders/paid', commande('6001', 'rembourse@exemple.test', 'RUNAX-COACH-109'));
  assert.equal((await coach.get('/api/coach/dossiers')).corps.length, 1);
  const rb = await webhook('refunds/create', { order_id: 6001, email: 'rembourse@exemple.test' });
  assert.equal(rb.corps.resultat.statut, 'termine');
  assert.equal((await coach.get('/api/coach/dossiers')).corps.length, 0);
  // Un produit qui n'est pas une formule de coaching est ignoré.
  assert.equal((await webhook('orders/paid', commande('7001', 'rembourse@exemple.test', 'T-SHIRT'))).corps.resultat.statut, 'ignore');
  // Paiement avant la création du compte : en attente, appliqué à la confirmation de l'adresse.
  assert.equal((await webhook('orders/paid', commande('8001', 'futur@exemple.test', 'RUNAX-COACH-109'))).corps.resultat.statut, 'compte_inconnu');
  const futur = await inscrire('Futur Test', 'futur@exemple.test', false);
  assert.equal((await coach.get('/api/coach/dossiers')).corps.length, 0, 'pas d’activation sans adresse confirmée');
  const jetonFutur = recus.find((m) => m.corps.to[0] === 'futur@exemple.test').corps.text.match(/#\/compte\/verifier\/([\w-]+)/)[1];
  await fetch(`${base}/api/compte/verifier`, {
    method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: jetonFutur }),
  });
  assert.deepEqual((await coach.get('/api/coach/dossiers')).corps.map((d) => d.athlete.nom), ['Futur Test']);
  void futur;
});

test('paiement : trois formules du site (Plan 49 $, Suivi avancé 109 $, Complet 199 $), la plus complète l’emporte', async () => {
  const admin = client();
  await admin.post('/api/connexion', { courriel: 'admin@exemple.test', motDePasse: 'motdepasse1' });
  await inscrire('Plan Test', 'plan@exemple.test');
  await inscrire('Mixte Test', 'mixte@exemple.test');
  assert.equal((await webhook('orders/paid', commande('9101', 'plan@exemple.test', 'RUNAX-COACH-49'))).corps.resultat.statut, 'active');
  // Panier avec deux formules : Complet passe avant Suivi avancé.
  const mixte = commande('9102', 'mixte@exemple.test', 'RUNAX-COACH-109');
  mixte.line_items.push({ sku: 'RUNAX-COACH-199', quantity: 1 });
  assert.equal((await webhook('orders/paid', mixte)).corps.resultat.statut, 'active');
  const ds = (await admin.get('/api/admin/dossiers')).corps;
  assert.equal(ds.find((x) => x.athlete.nom === 'Plan Test').formule, 'plan');
  assert.equal(ds.find((x) => x.athlete.nom === 'Mixte Test').formule, 'complet');
  // Les prix exposés viennent de config/offres.json, avec la mention des taxes.
  const conf = await (await fetch(`${base}/api/config`)).json();
  assert.deepEqual(conf.offres.filter((o) => o.type === 'coaching').map((o) => [o.libelle, o.prix]), [['Coaching humain personnalisé', 35], ['Plan', 49], ['Suivi avancé', 109], ['Complet', 199]]);
  assert.equal(conf.mentionTaxes, 'taxes applicables en sus');
});

test('paiement : sans secret configuré, la route refuse tout', async () => {
  const d2 = mkdtempSync(path.join(tmpdir(), 'runax-paiement2-'));
  const a2 = creerApp({ env: { RUNAX_DONNEES: d2, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => a2.serveur.listen(0, '127.0.0.1', ok));
  const r = await fetch(`http://127.0.0.1:${a2.serveur.address().port}/api/webhooks/shopify`, { method: 'POST', body: '{}', headers: { 'X-Shopify-Hmac-Sha256': signatureShopify('', '{}') } });
  assert.equal(r.status, 503);
  a2.serveur.close(); rmSync(d2, { recursive: true, force: true });
});

test('coaching humain à 35 CAD par mois : offre, lien et activation signée', async () => {
  const c = await inscrire('Plan Perso', 'plan35@exemple.test');
  const cfg = (await c.get('/api/config')).corps;
  const o = cfg.offres.find(o => o.formule === 'personnalise');
  assert.deepEqual([o.prix, o.devise, o.periode], [35, 'CAD', 'mois']);
  assert.deepEqual(cfg.paiement.liens, { personnalise: 'https://example.test/coaching' });
  const achat = commande('9001', 'plan35@exemple.test', 'BA35', new Date(maintenant).toISOString());
  achat.currency = 'CAD';
  achat.financial_status = 'paid';
  achat.line_items[0].price = '35.00';
  const r = await webhook('orders/paid', achat);
  assert.equal(r.corps.resultat.statut, 'active');
  const admin = client();
  await admin.post('/api/connexion', { courriel: 'admin@exemple.test', motDePasse: 'motdepasse1' });
  const d = (await admin.get('/api/admin/dossiers')).corps.find(d => d.athlete.nom === 'Plan Perso');
  assert.equal(d.formule, 'personnalise');
  assert.ok(d.coach);
});
