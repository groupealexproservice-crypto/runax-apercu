// Plafond de coût de l'assistant IA (1 $ US par mois par défaut) : réservation avant l'appel, coût réel après,
// limite par membre, changement de mois (America/Toronto), repli sur le mode règles, aucun appel au-delà.
// Faux service d'IA local : aucune clé réelle, aucun appel externe, aucun coût.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { lireConfig } from '../server/config.mjs';
import { creerBudgetIA, coutMaximal, coutUsd, moisToronto, ErreurBudgetIA } from '../server/ia-budget.mjs';
import { ouvrirBase } from '../server/db.mjs';

const IA = { plafondUsd: 1, prixEntreeUsdMtok: 15, prixSortieUsdMtok: 75, maxAppelsMembreMois: 4, maxJetonsSortie: 800, maxIterations: 3 };

test('configuration : plafond de 1 $ US par défaut ; tarifs par défaut signalés comme hypothèse majorante', () => {
  const c = lireConfig({ RUNAX_DONNEES: '/tmp/x' }).ia;
  assert.equal(c.plafondUsd, 1);
  assert.equal(c.prixParDefaut, true);
  assert.equal(c.maxJetonsSortie, 800); assert.equal(c.maxIterations, 3); assert.equal(c.maxAppelsMembreMois, 4);
  const r = lireConfig({ RUNAX_DONNEES: '/tmp/x', RUNAX_IA_PLAFOND_USD: '0.5', RUNAX_IA_PRIX_ENTREE_USD_MTOK: '3', RUNAX_IA_PRIX_SORTIE_USD_MTOK: '15' }).ia;
  assert.deepEqual([r.plafondUsd, r.prixEntreeUsdMtok, r.prixSortieUsdMtok, r.prixParDefaut], [0.5, 3, 15, false]);
  assert.equal(lireConfig({ RUNAX_DONNEES: '/tmp/x', RUNAX_IA_PLAFOND_USD: 'abc' }).ia.plafondUsd, 1, 'valeur invalide : retour au plafond de 1 $');
});

test('mois : suit le fuseau America/Toronto (minuit local, pas minuit UTC)', () => {
  assert.equal(moisToronto(Date.parse('2026-12-31T23:30:00-05:00')), '2026-12');
  assert.equal(moisToronto(Date.parse('2027-01-01T04:59:00Z')), '2026-12');
  assert.equal(moisToronto(Date.parse('2027-01-01T05:00:00Z')), '2027-01');
});

test('coût maximal : borné, croît avec l’entrée, une requête seule tient sous 1 $', () => {
  assert.ok(Math.abs(coutUsd(IA, 1e6, 0) - 15) < 1e-9 && Math.abs(coutUsd(IA, 0, 1e6) - 75) < 1e-9);
  const petit = coutMaximal(IA, 8000); const grand = coutMaximal(IA, 16000);
  assert.ok(petit > 0 && grand > petit && petit < 1, `petit=${petit}`);
});

function budgetDeTest(extra = {}) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-iab-'));
  const base = ouvrirBase(dossier);
  let t = Date.parse('2026-12-10T15:00:00Z');
  const b = creerBudgetIA({ base, conf: { ia: { ...IA, ...extra } }, maintenant: () => t });
  return { b, avancer: (ms) => { t += ms; }, nettoyer: () => { base.db.close(); rmSync(dossier, { recursive: true, force: true }); } };
}

test('budget : la réservation refuse ce qui dépasserait le plafond, le coût réel libère le reste', () => {
  const { b, nettoyer } = budgetDeTest({ maxAppelsMembreMois: 100 });
  const t1 = b.reserver('u1', 0.4); const t2 = b.reserver('u2', 0.4);
  assert.throws(() => b.reserver('u3', 0.4), (e) => e instanceof ErreurBudgetIA && e.code === 'plafond');
  b.regler(t1, { entree: 1000, sortie: 100 }); // coût réel : 0,0225 $
  b.regler(t2, null); // appel échoué sans rapport : le maximum réservé est compté
  const e = b.etat();
  assert.ok(Math.abs(e.coutUsd - (0.0225 + 0.4)) < 1e-6 && e.reserveUsd === 0, JSON.stringify(e));
  assert.ok(e.coutUsd + e.reserveUsd <= e.plafondUsd);
  assert.doesNotThrow(() => b.reserver('u3', 0.5));
  nettoyer();
});

test('budget : limite par membre, puis remise à zéro au changement de mois', () => {
  const { b, avancer, nettoyer } = budgetDeTest();
  for (let i = 0; i < 4; i++) b.regler(b.reserver('u1', 0.01), { entree: 10, sortie: 10 });
  assert.throws(() => b.reserver('u1', 0.01), (e) => e.code === 'membre');
  assert.doesNotThrow(() => b.reserver('u2', 0.01), 'un autre membre n’est pas touché');
  avancer(25 * 24 * 3600e3); // 4 janvier 2027
  assert.doesNotThrow(() => b.reserver('u1', 0.01), 'nouveau mois');
  assert.equal(b.etat().mois, '2027-01');
  nettoyer();
});

// --- Intégration : faux service d'IA, vrais appels HTTP du serveur ---------------------------------------------
let requetes = 0; let panne = false;
const faux = createServer((req, res) => {
  let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
    requetes++;
    const corps = JSON.parse(b);
    if (panne) { res.writeHead(500, { 'Content-Type': 'application/json' }); return res.end('{"type":"error","error":{"type":"api_error","message":"panne simulée"}}'); }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id: `msg_${requetes}`, type: 'message', role: 'assistant', model: corps.model, content: [{ type: 'text', text: 'Bonjour, voici une réponse IA de test.' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 200 } }));
  });
});
await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
const dossiers = [];
async function demarrerApp(plafond) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-iap-')); dossiers.push(dossier);
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_ADMINS: 'admin-ia@exemple.test', ANTHROPIC_API_KEY: 'cle-fictive-de-test', RUNAX_IA_MODELE: 'modele-fictif-de-test', ANTHROPIC_BASE_URL: `http://127.0.0.1:${faux.address().port}`,
    RUNAX_IA_PLAFOND_USD: String(plafond), RUNAX_IA_PRIX_ENTREE_USD_MTOK: '3', RUNAX_IA_PRIX_SORTIE_USD_MTOK: '15', RUNAX_IA_MAX_APPELS_MEMBRE_MOIS: '50' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  after(() => app.serveur.close());
  return { app, base: `http://127.0.0.1:${app.serveur.address().port}` };
}
after(() => { faux.closeAllConnections?.(); faux.close(); for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

async function compte(base, courriel) {
  let cookie = '';
  const req = async (m, c, b) => { const r = await fetch(base + c, { method: m, headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }); const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0]; return { statut: r.status, corps: await r.json() }; };
  const c = { get: (x) => req('GET', x), post: (x, b) => req('POST', x, b ?? {}) };
  assert.equal((await c.post('/api/inscription', { nom: 'Essai IA (test)', courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  await c.post('/api/assistant/consentement', { accepte: true });
  return c;
}

test('intégration : l’IA répond puis le plafond coupe ; plus aucun appel externe au-delà ; le coût réel est suivi', async () => {
  const { base } = await demarrerApp(0.1);
  const c = await compte(base, 'ia-a@exemple.test');
  const admin = await compte(base, 'admin-ia@exemple.test');
  let modes = [];
  for (let i = 0; i < 12; i++) {
    const r = await c.post('/api/assistant/messages', { texte: `Bonjour numéro ${i}` });
    assert.equal(r.statut, 200, JSON.stringify(r.corps));
    modes.push(r.corps.messages[1].mode);
    const e = (await admin.get('/api/admin/ia')).corps;
    assert.ok(e.coutUsd + e.reserveUsd <= e.plafondUsd + 1e-9, `plafond respecté : ${JSON.stringify(e)}`);
  }
  assert.equal(modes[0], 'ia');
  assert.equal(modes.at(-1), 'regles');
  const nbIa = modes.filter((m) => m === 'ia').length;
  assert.equal(requetes, nbIa, 'un appel externe par réponse IA, aucun après le plafond');
  assert.ok(nbIa >= 1 && nbIa < 12, `réponses IA : ${nbIa}`);
  const apres = (await c.post('/api/assistant/messages', { texte: 'Encore une question' })).corps.messages[1];
  assert.match(apres.texte, /plafond mensuel/);
  const e = (await admin.get('/api/admin/ia')).corps;
  assert.equal(e.appels, nbIa);
  assert.ok(Math.abs(e.coutUsd - nbIa * (1000 * 3 + 200 * 15) / 1e6) < 1e-6, 'coût = jetons rapportés × tarifs : ' + JSON.stringify(e));
  assert.equal(e.epuise, true);
  assert.equal((await c.get('/api/assistant')).corps.plafondAtteint, true);
  assert.equal((await c.get('/api/admin/ia')).statut, 403, 'réservé aux administrateurs');
});

test('intégration : panne du service d’IA → mode règles, et le maximum réservé est compté (prudence)', async () => {
  const { app, base } = await demarrerApp(1);
  const c = await compte(base, 'ia-b@exemple.test');
  panne = true;
  const r = await c.post('/api/assistant/messages', { texte: 'Bonjour en panne' });
  panne = false;
  assert.equal(r.statut, 200);
  assert.equal(r.corps.messages[1].mode, 'regles');
  assert.match(r.corps.messages[1].texte, /indisponible/);
  const l = app.base.get('SELECT * FROM ia_usage LIMIT 1');
  assert.equal(l.reserve_usd, 0, 'aucune réservation laissée en cours');
  assert.ok(l.cout_usd > 0 && l.cout_usd <= 1, 'le maximum réservé est compté : ' + l.cout_usd);
});
