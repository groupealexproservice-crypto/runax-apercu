// Webhooks Shopify (revue de sécurité, lot B) : verrou d'idempotence avant l'effet (livraisons simultanées),
// boutique attendue, reprise après un effet en échec. Aucun vrai paiement ni courriel (courriels en console).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { signatureShopify } from '../server/routes-paiement.mjs';

const SECRET = 'secret-webhook-de-test';
const BOUTIQUE = 'boutique-test.myshopify.com';
const apps = [];
function demarrer(extra = {}) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-pays-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SHOPIFY_WEBHOOK_SECRET: SECRET, RUNAX_SKU_COACHING_COMPLET: 'RUNAX-COACH-199', ...extra }, journal: { log: () => {}, error: () => {} }, horloge: () => Date.parse('2026-12-01T15:00:00Z') });
  apps.push({ app, dossier });
  return new Promise((ok) => app.serveur.listen(0, '127.0.0.1', () => ok({ app, base: `http://127.0.0.1:${app.serveur.address().port}` })));
}
after(() => { for (const { app, dossier } of apps) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

async function webhook(base, sujet, corps, { id = crypto.randomUUID(), domaine } = {}) {
  const brut = JSON.stringify(corps);
  const r = await fetch(`${base}/api/webhooks/shopify`, { method: 'POST', body: brut, headers: { 'Content-Type': 'application/json', 'X-Shopify-Topic': sujet, 'X-Shopify-Webhook-Id': id, 'X-Shopify-Hmac-Sha256': signatureShopify(SECRET, brut), ...(domaine ? { 'X-Shopify-Shop-Domain': domaine } : {}) } });
  return { statut: r.status, corps: await r.json() };
}
async function inscrire(base, courriel, app) {
  const r = await fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: 'Payeur (test)', courriel, motDePasse: 'motdepasse1', conditions: true }) });
  assert.equal(r.status, 201);
  app.base.run('UPDATE utilisateurs SET courriel_verifie = 1 WHERE courriel = ?', courriel); // courriel déjà confirmé (simulé)
}
const commande = (id, courriel) => ({ id, email: courriel, processed_at: '2026-12-01T15:00:00Z', line_items: [{ sku: 'RUNAX-COACH-199', quantity: 1 }] });

test('six livraisons simultanées du même webhook : un seul effet (31 jours, pas 186)', async () => {
  const { app, base } = await demarrer();
  await inscrire(base, 'course-w@exemple.test', app);
  const corps = commande('9001', 'course-w@exemple.test');
  const rs = await Promise.all(Array.from({ length: 6 }, () => webhook(base, 'orders/paid', corps, { id: 'wh-simultane' })));
  assert.ok(rs.every((r) => r.statut === 200));
  assert.equal(rs.filter((r) => !r.corps.rejoue).length, 1, 'une seule livraison traitée');
  const lignes = app.base.all("SELECT * FROM paiements WHERE cle = 'wh-simultane'");
  assert.equal(lignes.length, 1);
  const dossiers = app.base.all('SELECT * FROM coaching_dossiers');
  assert.equal(dossiers.length, 1, 'dossier de coaching créé');
  assert.equal(dossiers[0].fin, Date.parse('2026-12-01T15:00:00Z') + 31 * 86400e3);
});

test('même commande sans identifiant de webhook : clé sujet:commande, un seul effet', async () => {
  const { app, base } = await demarrer();
  await inscrire(base, 'sans-id@exemple.test', app);
  const brut = JSON.stringify(commande('9002', 'sans-id@exemple.test'));
  const envoyer = () => fetch(`${base}/api/webhooks/shopify`, { method: 'POST', body: brut, headers: { 'Content-Type': 'application/json', 'X-Shopify-Topic': 'orders/paid', 'X-Shopify-Hmac-Sha256': signatureShopify(SECRET, brut) } }).then((r) => r.json());
  const rs = await Promise.all([envoyer(), envoyer(), envoyer()]);
  assert.equal(rs.filter((r) => !r.rejoue).length, 1);
  assert.equal(app.base.all("SELECT * FROM paiements WHERE commande = '9002'").length, 1);
});

test('boutique attendue : un webhook d’une autre boutique (même signé) est refusé ; la bonne passe', async () => {
  const { app, base } = await demarrer({ RUNAX_SHOPIFY_DOMAINE_INTERNE: BOUTIQUE });
  await inscrire(base, 'boutique-w@exemple.test', app);
  const corps = commande('9003', 'boutique-w@exemple.test');
  assert.equal((await webhook(base, 'orders/paid', corps, { domaine: 'autre.myshopify.com' })).statut, 401);
  assert.equal((await webhook(base, 'orders/paid', corps, {})).statut, 401, 'en-tête absent');
  const ok = await webhook(base, 'orders/paid', corps, { domaine: BOUTIQUE.toUpperCase() });
  assert.equal(ok.statut, 200); assert.match(ok.corps.resultat.statut, /^active/);
});

test('coaching 35 CAD : montant, devise, commande unique et annulation liée', async () => {
  const { app, base } = await demarrer({ BENEX_SKU_COACHING_35: 'BA35' });
  const email = 'contrat@exemple.test';
  await inscrire(base, email, app);
  const ligne = { sku: 'BA35', price: '35.00', quantity: 1 };
  const achat = { ...commande('3591', email), financial_status: 'paid', currency: 'CAD', line_items: [ligne] };
  for (const variante of [{ line_items: [{ ...ligne, total_discount: '35.00' }] }, { currency: 'USD' }, { financial_status: 'pending' }, { line_items: [{ ...ligne, price: '3.50' }] }]) {
    const r = await webhook(base, 'orders/paid', { ...achat, ...variante });
    assert.equal(r.corps.resultat.statut, 'a_verifier');
  }
  assert.equal(app.base.get('SELECT count(*) n FROM coaching_dossiers').n, 0);
  assert.equal((await webhook(base, 'orders/paid', achat)).corps.resultat.statut, 'active_sans_coach');
  assert.equal((await webhook(base, 'orders/paid', achat)).corps.rejoue, true);
  const partiel = await webhook(base, 'refunds/create', { order_id: '3591', refund_line_items: [] });
  assert.equal(partiel.corps.resultat.statut, 'a_verifier');
  await webhook(base, 'orders/cancelled', { id: 'autre', email });
  assert.equal(app.base.get('SELECT statut FROM coaching_dossiers').statut, 'actif');
  await webhook(base, 'orders/cancelled', { id: '3591' });
  assert.equal(app.base.get('SELECT statut FROM coaching_dossiers').statut, 'termine');
});
