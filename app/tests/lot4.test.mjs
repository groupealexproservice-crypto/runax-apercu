// Lot 4 : recalcul automatique des semaines à venir (unitaire et via l'API).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { genererPlan, toutesSeances } from '../shared/plan.mjs';
import { recalculerFutur, bilanSemaines } from '../shared/recalcul.mjs';
import { ajouterJours } from '../shared/dates.mjs';

const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };
const faites = (plan, semaines, part) => plan.semaines.filter((s) => semaines.includes(s.numero))
  .flatMap((s) => s.seances.slice(0, Math.round(s.seances.length * part))).map((s) => ({ id: `a-${s.id}`, sport: 'course', jour: s.date, seanceId: s.id }));

test('recalcul : consolidation si moins de la moitié des séances faites, sans séance ajoutée', () => {
  const p = genererPlan(q5k, 'p');
  const auj = p.semaines[6].debut; // lundi de S7 : bilan de S5 et S6
  const acts = faites(p, [5, 6], 1 / 3);
  const b = bilanSemaines(p, acts, auj);
  assert.ok(b.assiduite < 0.5);
  const r = recalculerFutur(p, { aujourdhui: auj, activites: acts });
  assert.equal(r.decision, 'consolidation');
  for (const k of [7, 8]) {
    const avant = p.semaines[k], apres = r.plan.semaines[k];
    assert.ok(apres.seances.length <= avant.seances.length, 'jamais de séance ajoutée');
    assert.ok(apres.volumeMin < avant.volumeMin, `semaine ${k + 1} allégée`);
  }
  // Semaine en cours et passé intacts.
  assert.deepEqual(r.plan.semaines.slice(0, 7), p.semaines.slice(0, 7));
  assert.ok(r.plan.semaines[7].recalcul.motif.includes('%'));
});

test('recalcul : plan inchangé si les séances sont faites ; suspension en cas de douleur', () => {
  const p = genererPlan(q5k, 'p');
  const auj = p.semaines[6].debut;
  const toutes = faites(p, [5, 6], 1);
  const ok = recalculerFutur(p, { aujourdhui: auj, activites: toutes });
  assert.equal(ok.decision, 'progression');
  assert.equal(ok.changements.length, 0);
  const douleur = recalculerFutur(p, { aujourdhui: auj, activites: toutes, effortSuspendu: true });
  assert.equal(douleur.decision, 'suspension');
  const s8 = douleur.plan.semaines[7].seances;
  assert.ok(s8.every((s) => !['tempo', 'intervalles', 'cotes', 'piste'].includes(s.type)), 'aucune intensité');
  // Les 14 jours avant une course gardent leur affûtage.
  assert.equal(recalculerFutur(p, { aujourdhui: p.debut, activites: [] }), null, 'rien en première semaine');
});

let app, base, dossier, maintenant;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-lot4-'));
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: () => {}, error: () => {} }, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}

test('API : un recalcul par semaine, signé BENEX ATHLETIC, visible dans l’historique', async () => {
  const c = client();
  await c.post('/api/inscription', { nom: 'Recalcul Test', courriel: 'recalcul@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const plan = (await c.post('/api/plan', { questionnaire: q5k, cle: `c-${crypto.randomUUID()}` })).corps.plan;
  // Une seule sortie faite en semaines 2 et 3.
  const s = plan.semaines[1].seances[0];
  const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ secondes: 1500, debut: Date.parse(`${s.date}T22:00:00Z`) });
  await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie (test)', seanceId: s.id, jour: s.date });
  maintenant = Date.parse(`${plan.semaines[3].debut}T15:00:00Z`); // lundi de S4
  const p1 = (await c.get('/api/plan')).corps.plan;
  assert.equal(p1.version, 2);
  assert.equal(p1.recalcul.decision, 'consolidation');
  assert.ok(p1.semaines[4].volumeMin < plan.semaines[4].volumeMin);
  const p2 = (await c.get('/api/plan')).corps.plan;
  assert.equal(p2.version, 2, 'pas de second recalcul la même semaine');
  const hist = (await c.get('/api/plan/historique')).corps.changements;
  assert.equal(hist[0].type, 'recalcul');
  assert.equal(hist[0].auteur.nom, 'BENEX ATHLETIC');
  assert.equal(hist[0].auteur.role, 'systeme');
  // Annulable comme les autres ajustements.
  const ann = await c.post(`/api/plan/changements/${hist[0].id}/annuler`, { versionAttendue: 2, cle: `a-${crypto.randomUUID()}` });
  assert.equal(ann.statut, 200, JSON.stringify(ann.corps));
  assert.equal(ann.corps.plan.semaines[4].volumeMin, plan.semaines[4].volumeMin);
  assert.equal(toutesSeances(ann.corps.plan).length, toutesSeances(plan).length);
  void ajouterJours;
});

test('suivi en direct : approximatif par défaut, précis sur choix, arrêt et expiration coupent l’accès', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const a = client();
  await a.post('/api/inscription', { nom: 'Live Test', courriel: 'live@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  const intrus = client();
  await intrus.post('/api/inscription', { nom: 'Intrus Test', courriel: 'intrus@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  const s = (await a.post('/api/direct', { dureeH: 1 })).corps;
  assert.equal(s.precis, false);
  const jeton = s.url.split('/direct/')[1];
  const publique = (j) => fetch(`${base}/api/direct/public/${j}`).then(async (r) => ({ statut: r.status, corps: await r.json() }));
  assert.equal((await publique(jeton)).corps.position, null, 'rien avant la première position');
  assert.equal((await a.put(`/api/direct/${s.id}/position`, { lat: 45.508812, lon: -73.587414, acc: 6, distanceM: 2345, dureeMs: 840000 })).statut, 200);
  assert.equal((await intrus.put(`/api/direct/${s.id}/position`, { lat: 1, lon: 1 })).statut, 404);
  let v = (await publique(jeton)).corps;
  assert.deepEqual([v.position.lat, v.position.lon, v.position.approximative], [45.51, -73.59, true]);
  assert.equal(v.distanceM, 2345);
  assert.equal(JSON.stringify(v).includes('@'), false);
  // Position précise : choix distinct.
  assert.equal((await a.req('PATCH', `/api/direct/${s.id}`, { precis: true })).statut, 200);
  v = (await publique(jeton)).corps;
  assert.equal(v.position.lat, 45.508812);
  // Arrêt immédiat : plus de position, plus d'envoi.
  await a.req('DELETE', `/api/direct/${s.id}`);
  v = (await publique(jeton)).corps;
  assert.equal(v.statut, 'termine');
  assert.equal(v.position, null);
  assert.equal((await a.put(`/api/direct/${s.id}/position`, { lat: 45.5, lon: -73.5 })).statut, 410);
  // Expiration.
  const s2 = (await a.post('/api/direct', { dureeH: 1 })).corps;
  await a.put(`/api/direct/${s2.id}/position`, { lat: 45.5, lon: -73.5 });
  maintenant += 2 * 3600e3;
  const v2 = (await publique(s2.url.split('/direct/')[1])).corps;
  assert.equal(v2.statut, 'expire');
  assert.equal(v2.position, null);
  assert.equal((await publique('inconnu')).statut, 404);
});
