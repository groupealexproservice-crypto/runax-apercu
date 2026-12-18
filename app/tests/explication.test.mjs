// Explications du plan par l'assistant : données réelles du plan, aucune invention,
// et une réponse de changement renvoie vers l'historique au lieu d'un faux motif.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { genererPlan, toutesSeances, objectif } from '../shared/plan.mjs';
import { demandeExplication, expliquerSeance, expliquerPlan } from '../shared/explication.mjs';
import { PHASES } from '../shared/bibliotheque.mjs';

const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 1680 };
const plan = genererPlan(q5k, 'plan-test');
const aujourdhui = '2026-12-01';

test('détection des questions d’explication', () => {
  for (const t of ['pourquoi cette seance', 'explique-moi mon plan', 'c’est quoi la phase affutage', 'a quoi sert cette semaine']) assert.equal(demandeExplication(t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/’/g, "'")), true, t);
  assert.equal(demandeExplication('prochaine seance'), false);
});

test('pourquoi une séance : phase et but tirés du plan, pas inventés', () => {
  const s = toutesSeances(plan).find((x) => x.date >= aujourdhui);
  const t = expliquerSeance(plan, s);
  assert.ok(t.includes(s.date));
  assert.ok(t.includes(PHASES[s.phase].libelle), 'la phase réelle est citée');
});

test('explication du plan : objectif réel et phase en cours', () => {
  const t = expliquerPlan(plan, aujourdhui);
  assert.ok(t.includes(objectif(plan.objectif).libelle.toLowerCase()));
  assert.ok(t.includes(PHASES[plan.semaines[0].phase].libelle));
});

test('plan vide ou séances passées : pas d’erreur', () => {
  const sansSeances = { ...plan, semaines: [] };
  assert.doesNotThrow(() => expliquerPlan(sansSeances, aujourdhui));
  assert.equal(typeof expliquerPlan(plan, '2030-01-01'), 'string');
});

// --- API : mode règles, athlète réel ---
const silencieux = { log: () => {}, error: () => {} };
const serveurs = [];
after(() => { for (const { app, dossier } of serveurs) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

async function athleteAvecPlan() {
  const maintenant = Date.parse('2026-12-01T15:00:00Z');
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-explication-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: silencieux, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  serveurs.push({ app, dossier });
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  let cookie = '';
  const req = async (m, c, b) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + c, { method: m, headers: h, body: b === undefined ? undefined : JSON.stringify(b) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  await req('POST', '/api/inscription', { nom: 'Ana Test', courriel: 'ana@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  await req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const p = await req('POST', '/api/plan', { questionnaire: q5k, cle: `creation-${crypto.randomUUID()}` });
  assert.equal(p.statut, 201);
  return req;
}
const dire = (req, texte) => req('POST', '/api/assistant/messages', { texte, cle: `m-${crypto.randomUUID()}` });

test('assistant : « pourquoi cette séance » explique avec les données du plan', async () => {
  const req = await athleteAvecPlan();
  const rep = (await dire(req, 'Pourquoi cette séance ?')).corps.messages.at(-1);
  assert.equal(rep.mode, 'regles');
  assert.match(rep.texte, /phase/);
  assert.match(rep.texte, /ton coach BENEX ATHLETIC, si tu es suivi/);
});

test('assistant : « pourquoi mon plan a changé » renvoie à l’historique, sans faux motif', async () => {
  const req = await athleteAvecPlan();
  const rep = (await dire(req, 'Pourquoi mon plan a changé ?')).corps.messages.at(-1);
  assert.match(rep.texte, /historique des versions/);
  assert.equal(rep.donnees.lien, '#/entrainement');
});
