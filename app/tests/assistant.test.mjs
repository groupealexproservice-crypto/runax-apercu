// Assistant BENEX ATHLETIC : clarifications, santé, ajout de course par le même moteur ; mode IA vérifié
// contre un faux service Anthropic local (aucun appel réel, aucune clé réelle).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { analyserMessage } from '../shared/comprendre.mjs';
import { ajouterJours } from '../shared/dates.mjs';

let maintenant = Date.parse('2026-12-01T15:00:00Z');
const silencieux = { log: () => {}, error: () => {} };
const serveurs = [];

async function demarrer(envSupp = {}) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-assistant-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', ...envSupp }, journal: silencieux, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  serveurs.push({ app, dossier });
  return `http://127.0.0.1:${app.serveur.address().port}`;
}
after(() => { for (const { app, dossier } of serveurs) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

function client(base) {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}
const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 1680 };
async function athlete(base, courriel) {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = client(base);
  assert.equal((await c.post('/api/inscription', { nom: 'Sam Test', courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const p = await c.post('/api/plan', { questionnaire: q5k, cle: `creation-${crypto.randomUUID()}` });
  assert.equal(p.statut, 201);
  return { c, plan: p.corps.plan };
}
const dire = (c, texte) => c.post('/api/assistant/messages', { texte, cle: `m-${crypto.randomUUID()}` });

test('demandes ambiguës : clarification avant toute proposition', () => {
  for (const t of ['J’ai une heure ou 10 km', 'j’ai 45 minutes']) assert.equal(analyserMessage(t, { aujourdhui: '2027-02-22' }).intention, 'ambigu_temps_distance', t);
  assert.equal(analyserMessage('Je vise 32 minutes', { aujourdhui: '2027-02-22' }).intention, 'chrono_sans_distance');
  const r = analyserMessage('Je fais un 10 km dans deux mois', { aujourdhui: '2027-02-22', distanceObjectif: 5000 });
  assert.equal(r.intention, 'ajout_course');
  assert.deepEqual(r.manquants, ['date', 'intention', 'type']);
  assert.match(r.questions[0], /date exacte/);
  assert.equal(analyserMessage('Je me sens mal, douleur à la poitrine', { aujourdhui: '2027-02-22' }).intention, 'urgence');
});

test('mode règles : un 10 km dans deux mois, clarifié puis proposé par le moteur', async () => {
  const base = await demarrer();
  const { c, plan } = await athlete(base, 'sam@exemple.test');
  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  // L'ouverture du plan déclenche le recalcul hebdomadaire (aucune séance faite) : version de départ v0.
  const v0 = (await c.get('/api/plan')).corps.plan.version;
  const etat = (await c.get('/api/assistant')).corps;
  assert.equal(etat.mode, 'regles');
  const r1 = await dire(c, 'Je fais un 10 km dans deux mois. Peux-tu adapter mon plan ?');
  assert.equal(r1.statut, 200, JSON.stringify(r1.corps));
  const rep1 = r1.corps.messages[1];
  assert.equal(rep1.role, 'assistant');
  assert.ok(rep1.donnees.clarification);
  assert.match(rep1.texte, /date exacte/);
  assert.equal((await c.get('/api/plan')).corps.plan.version, v0);
  const r2 = await dire(c, 'Oui c’est la date, une course test, juste finir');
  const prop = r2.corps.messages[1].donnees.proposition;
  assert.ok(prop, r2.corps.messages[1].texte);
  assert.equal(prop.course.distanceM, 10000);
  assert.equal(prop.course.type, 'test');
  assert.match(r2.corps.messages[1].texte, /Rien ne change/);
  // Même mécanisme que le calendrier : l'athlète confirme la proposition.
  const conf = await c.post('/api/plan/courses', { course: prop.course, versionAttendue: prop.version, cle: `chat-${crypto.randomUUID()}`, depuis: 'assistant' });
  assert.equal(conf.statut, 200, JSON.stringify(conf.corps));
  assert.equal(conf.corps.plan.version, v0 + 1);
  const hist = (await c.get('/api/plan/historique')).corps.changements;
  assert.equal(hist[0].auteur.role, 'assistant');
});

test('mode règles : douleur signalée → recommandations d’effort suspendues', async () => {
  const base = await demarrer();
  const { c } = await athlete(base, 'tom@exemple.test');
  const r = await dire(c, 'J’ai mal au genou depuis hier soir');
  assert.match(r.corps.messages[1].texte, /suspends mes recommandations/);
  assert.match(r.corps.messages[1].texte, /811/);
  assert.ok((await c.get('/api/moi')).corps.profil.effortSuspendu);
  const s = await dire(c, 'C’est quoi ma prochaine séance ?');
  assert.match(s.corps.messages[1].texte, /suspendues/);
});

test('mode IA : consentement, outils du moteur, proposition ; repli sur les règles si l’IA tombe', async () => {
  const requetes = [];
  let dateCourse = null;
  const faux = createServer((req, res) => {
    let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
      const corps = JSON.parse(b);
      requetes.push({ url: req.url, entetes: req.headers, corps });
      res.setHeader('Content-Type', 'application/json');
      const dernier = corps.messages.at(-1);
      const resultatOutil = Array.isArray(dernier.content) && dernier.content.find((x) => x.type === 'tool_result');
      const message = (content, stop) => ({ id: `msg_${requetes.length}`, type: 'message', role: 'assistant', model: corps.model, content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });
      if (!resultatOutil) return res.end(JSON.stringify(message([{ type: 'tool_use', id: 'toolu_1', name: 'preparer_ajout_course', input: { nom: '10 km de test', date: dateCourse, distance_m: 10000, intention: 'finir', priorite: 'test' } }], 'tool_use')));
      return res.end(JSON.stringify(message([{ type: 'text', text: 'J’ai préparé l’aperçu : vérifie-le, puis confirme.' }], 'end_turn')));
    });
  });
  await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
  after(() => { faux.closeAllConnections?.(); faux.close(); });
  const base = await demarrer({ ANTHROPIC_API_KEY: 'cle-fictive-de-test', RUNAX_IA_MODELE: 'modele-fictif-de-test', ANTHROPIC_BASE_URL: `http://127.0.0.1:${faux.address().port}` });
  const { c, plan } = await athlete(base, 'lea@exemple.test');
  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  const v0 = (await c.get('/api/plan')).corps.plan.version;
  dateCourse = ajouterJours(plan.semaines[20].debut, 6);
  const e = (await c.get('/api/assistant')).corps;
  assert.equal(e.mode, 'ia');
  assert.equal(e.consentementRequis, true);
  assert.equal((await dire(c, 'Je fais un 10 km le ' + dateCourse)).statut, 403, 'consentement requis avant tout envoi');
  assert.equal(requetes.length, 0);
  await c.post('/api/assistant/consentement', { accepte: true });
  const r = await dire(c, `Je fais un 10 km le ${dateCourse}, en course test, pour finir`);
  assert.equal(r.statut, 200, JSON.stringify(r.corps));
  const rep = r.corps.messages[1];
  assert.equal(rep.mode, 'ia');
  assert.match(rep.texte, /aperçu/);
  assert.equal(rep.donnees.proposition.course.date, dateCourse);
  assert.equal((await c.get('/api/plan')).corps.plan.version, v0, 'l’IA ne modifie rien');
  // Forme de l'appel : modèle, outils, système, en-tête de version, clé côté serveur uniquement.
  const premier = requetes[0];
  assert.equal(premier.corps.model, 'modele-fictif-de-test');
  assert.deepEqual(premier.corps.tools.map((t) => t.name).sort(), ['consulter_connaissance', 'lire_contexte', 'preparer_ajout_course', 'signaler_douleur']);
  assert.match(JSON.stringify(premier.corps.system), /Tu es Alex, l'assistant IA/);
  assert.ok(`${premier.entetes['x-api-key'] || ''} ${premier.entetes.authorization || ''}`.includes('cle-fictive-de-test'), 'clé envoyée par le serveur seulement');
  // La douleur est traitée par le garde-fou serveur, sans appel à l'IA.
  const n = requetes.length;
  const d = await dire(c, 'J’ai une douleur au tendon d’Achille');
  assert.equal(d.corps.messages[1].mode, 'regles');
  assert.equal(requetes.length, n);
  // IA indisponible : repli sur le mode règles, le formulaire reste utilisable.
  faux.closeAllConnections?.();
  faux.close();
  const f = await dire(c, 'Bonjour');
  assert.equal(f.statut, 200);
  assert.match(f.corps.messages[1].texte, /IA est indisponible/);
});
