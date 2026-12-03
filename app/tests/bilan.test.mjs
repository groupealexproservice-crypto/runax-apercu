// Bilan de semaine : mêmes statuts que le calendrier, aucune séance ajoutée pour compenser.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { genererPlan, toutesSeances } from '../shared/plan.mjs';
import { lundiDe, bilanSemaine, texteBilan } from '../shared/bilan.mjs';
import { ajouterJours } from '../shared/dates.mjs';

const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 1680 };
const plan = genererPlan(q5k, 'plan-bilan');

test('lundi de la semaine', () => {
  assert.equal(lundiDe('2026-12-02'), '2026-11-30'); // mercredi
  assert.equal(lundiDe('2026-11-30'), '2026-11-30'); // lundi
  assert.equal(lundiDe('2026-12-06'), '2026-11-30'); // dimanche
});

test('bilan : une séance réalisée, les séances passées sans sortie manquées, celle du jour à venir', () => {
  const premiere = toutesSeances(plan)[0];
  const debut = lundiDe(premiere.date);
  const fin = ajouterJours(debut, 6);
  const attendues = toutesSeances(plan).filter((s) => s.date >= debut && s.date <= fin).length;
  const activites = [{ id: 'a1', seanceId: premiere.id, jour: premiere.date, sport: 'course' }];
  const b = bilanSemaine(plan, activites, fin);
  assert.equal(b.prevues, attendues);
  assert.equal(b.realisees, 1, 'la séance rattachée compte comme réalisée');
  // Un mercredi passé sans sortie est manqué ; la séance du dimanche même (date = aujourd’hui) reste à venir.
  assert.equal(b.manquees, attendues - 2);
  assert.equal(b.aVenir, 1);
});

test('bilan : avant la semaine, tout est à venir, rien n’est manqué', () => {
  const premiere = toutesSeances(plan)[0];
  const veille = ajouterJours(lundiDe(premiere.date), -1);
  const b = bilanSemaine(plan, [], veille);
  assert.equal(b.manquees, 0);
  assert.equal(b.aVenir, b.prevues);
});

test('texte de bilan : factuel, et jamais une séance ajoutée pour compenser', () => {
  const t = texteBilan({ prevues: 3, realisees: 1, manquees: 2, aVenir: 0 });
  assert.match(t, /1 séance réalisée sur 3/);
  assert.match(t, /on ne la rattrape pas en ajoutant une séance/);
  assert.equal(texteBilan({ prevues: 0, realisees: 0, manquees: 0, aVenir: 0 }), 'Aucune séance prévue cette semaine.');
  assert.match(texteBilan({ prevues: 2, realisees: 2, manquees: 0, aVenir: 0 }), /Semaine complète/);
});

// --- API ---
const silencieux = { log: () => {}, error: () => {} };
const serveurs = [];
after(() => { for (const { app, dossier } of serveurs) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

test('assistant : « comment se passe ma semaine » renvoie le bilan réel', async () => {
  const maintenant = Date.parse('2026-12-02T15:00:00Z');
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-bilan-'));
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
  await req('POST', '/api/inscription', { nom: 'Bea Test', courriel: 'bea@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  await req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  assert.equal((await req('POST', '/api/plan', { questionnaire: q5k, cle: `creation-${crypto.randomUUID()}` })).statut, 201);
  const rep = (await req('POST', '/api/assistant/messages', { texte: 'Comment se passe ma semaine ?', cle: `m-${crypto.randomUUID()}` })).corps.messages.at(-1);
  assert.match(rep.texte, /Cette semaine|Aucune séance prévue/);
  assert.equal(rep.mode, 'regles');
  assert.ok(rep.donnees.bilan);
});
