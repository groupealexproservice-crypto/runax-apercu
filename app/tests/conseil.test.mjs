// Conseil personnalisé : règles explicites, par ordre de priorité, sans conseil inventé.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { conseilPersonnalise, phaseEnCours, texteConseil } from '../shared/conseil.mjs';
import { genererPlan } from '../shared/plan.mjs';

test('priorité : santé, puis régularité, puis phase, puis niveau', () => {
  assert.equal(conseilPersonnalise({ effortSuspendu: true, bilan: { manquees: 3 }, phase: 'affutage' }).id, 'sante');
  assert.equal(conseilPersonnalise({ bilan: { manquees: 1 }, phase: 'affutage' }).id, 'regularite');
  assert.equal(conseilPersonnalise({ phase: 'affutage', niveau: 'debutant' }).id, 'affutage');
  assert.equal(conseilPersonnalise({ niveau: 'debutant' }).id, 'debutant');
  assert.equal(conseilPersonnalise({ phase: 'developpement' }).id, 'intensite');
  assert.equal(conseilPersonnalise({}).id, 'fondation');
});

test('chaque conseil renvoie à un repère existant, ou à aucun', () => {
  for (const c of [conseilPersonnalise({ effortSuspendu: true }), conseilPersonnalise({ niveau: 'debutant' }), conseilPersonnalise({ phase: 'developpement' }), conseilPersonnalise({ bilan: { manquees: 1 } })]) {
    if (c.repere) assert.ok(texteConseil(c).includes('Repère :'), c.id);
    else assert.ok(!texteConseil(c).includes('Repère :'), c.id);
  }
});

test('la phase en cours vient du plan', () => {
  const q = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 1680 };
  const plan = genererPlan(q, 'plan-conseil');
  assert.equal(phaseEnCours(plan, '2026-12-01'), plan.semaines[0].phase);
  assert.equal(phaseEnCours({ semaines: [] }, '2026-12-01'), null);
});

const silencieux = { log: () => {}, error: () => {} };
const serveurs = [];
after(() => { for (const { app, dossier } of serveurs) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

async function athlete(courriel) {
  const maintenant = Date.parse('2026-12-01T15:00:00Z');
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-conseil-'));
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
  await req('POST', '/api/inscription', { nom: 'Eve Test', courriel, motDePasse: 'motdepasse1', conditions: true });
  await req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const q = { objectif: '5k', niveau: 'debutant', frequence: '3-4', plusLongueMin: 30, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: null, objectifTemps: null };
  const p = await req('POST', '/api/plan', { questionnaire: q, cle: `creation-${crypto.randomUUID()}` });
  assert.equal(p.statut, 201, JSON.stringify(p.corps));
  return req;
}
const dire = (req, texte) => req('POST', '/api/assistant/messages', { texte, cle: `m-${crypto.randomUUID()}` });

test('assistant : conseil selon le niveau réel du plan', async () => {
  const req = await athlete('eve@exemple.test');
  const rep = (await dire(req, 'Que me conseilles-tu ?')).corps.messages.at(-1);
  assert.equal(rep.mode, 'regles');
  assert.equal(rep.donnees.conseil, 'debutant');
  assert.match(rep.texte, /Construire doucement/);
});

test('assistant : après une douleur, le conseil passe par la récupération', async () => {
  const req = await athlete('fay@exemple.test');
  await dire(req, 'J’ai mal au genou depuis hier');
  const rep = (await dire(req, 'Quoi faire maintenant ?')).corps.messages.at(-1);
  assert.equal(rep.donnees.conseil, 'sante');
});
