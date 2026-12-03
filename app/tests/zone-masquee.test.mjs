// Lot S6a : audit de non-fuite de la zone masquée. Pour un tiers, aucun champ de la sortie (trace, pauses,
// lacunes, séries, aperçu de liste, fil, profil) ne doit révéler un point (ni un moment, ni un carnet privé)
// lié à la zone de départ ou d'arrivée. Le propriétaire voit tout. Comptes et trace fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive, M_PAR_DEG_LAT } from './aides.mjs';
import * as T from '../shared/track.mjs';
import { distanceM } from '../shared/geo.mjs';

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-zone-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: () => {}, error: () => {} } });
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
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}) };
}
async function compte(nom, courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  c.id = (await c.get('/api/moi')).corps.id;
  return c;
}
/** Course avec une pause près du départ, une perte de signal près de l'arrivée et un carnet de séries. */
let graine = 0;
function traceAvecPauseEtLacune() {
  const t = courseFictive({
    secondes: 900, vitesse: 3, debut: Date.UTC(2026, 10, 30, 12) + (++graine) * 86400e3,
    actions: { 20: (tr, ms) => T.pause(tr, ms), 60: (tr, ms) => T.reprendre(tr, ms) },
    sauter: (s) => s >= 800 && s < 830,
  });
  const { candidats, dernierBonT, dernierFix, ...o } = t;
  return o;
}
const SERIES = [{ exercice: 'Squat (test)', repetitions: 8, chargeKg: 60 }];

let lea, max, ids = {};
test('mise en place : Max suit Léa ; une sortie par rayon de masquage (0, 200, 500, 1000 m)', async () => {
  lea = await compte('Léa (test)', 'lea-z@exemple.test');
  max = await compte('Max (test)', 'max-z@exemple.test');
  await max.post(`/api/membres/${lea.id}/suivre`);
  assert.equal((await lea.post(`/api/demandes/${max.id}`, { decision: 'accepter' })).statut, 200);
  for (const rayon of [0, 200, 500, 1000]) {
    const a = await lea.post('/api/activites', { id: crypto.randomUUID(), trace: traceAvecPauseEtLacune(), titre: `Sortie ${rayon} m (test)`, source: 'gps', series: SERIES });
    assert.equal(a.statut, 201, JSON.stringify(a.corps));
    const id = a.corps.id || a.corps.activite?.id;
    const p = await lea.post(`/api/activites/${id}/publication`, { visibilite: 'abonnes', masquage: rayon });
    assert.equal(p.statut, 200, JSON.stringify(p.corps));
    ids[rayon] = id;
  }
});

test('le propriétaire voit tout : trace, pauses, lacunes, séries', async () => {
  const d = (await lea.get(`/api/activites/${ids[1000]}`)).corps;
  assert.ok(d.trace.pauses.length >= 1, 'pause visible du propriétaire');
  assert.ok(d.trace.lacunes.length >= 1, 'lacune visible du propriétaire');
  assert.equal(d.series.length, 1);
  assert.ok(d.trace.segments.flat().length > 500);
});

for (const rayon of [0, 200, 500, 1000]) {
  test(`tiers, masquage ${rayon} m : ni pauses, ni lacunes, ni séries, ni point dans la zone`, async () => {
    const d = (await max.get(`/api/activites/${ids[rayon]}`)).corps;
    assert.deepEqual(d.trace.pauses, [], 'pauses');
    assert.deepEqual(d.trace.lacunes, [], 'lacunes');
    assert.deepEqual(d.trace.interruptions, [], 'interruptions');
    assert.deepEqual(d.series, [], 'séries');
    const brut = (await lea.get(`/api/activites/${ids[rayon]}`)).corps.trace.segments;
    const depart = brut[0][0]; const dern = brut.at(-1); const arrivee = dern.at(-1);
    const dehors = (p) => distanceM({ lat: p.lat ?? p[0], lon: p.lon ?? p[1] }, depart) > rayon && distanceM({ lat: p.lat ?? p[0], lon: p.lon ?? p[1] }, arrivee) > rayon;
    if (rayon > 0) for (const seg of d.trace.segments) for (const p of seg) assert.ok(dehors(p), 'point de la trace dans la zone masquée');
    else assert.ok(d.trace.segments.flat().length > 500, 'sans masquage, la trace complète est visible');
    const ligne = (await max.get(`/api/activites/${ids[rayon]}`)).corps;
    assert.equal(ligne.resume.rejets, undefined);
  });
}

test('tiers : liste, fil et profil — aperçu hors zone, pas de séries, pas de zone dans le résumé', async () => {
  const brut = (await lea.get(`/api/activites/${ids[1000]}`)).corps.trace.segments;
  const depart = brut[0][0]; const arrivee = brut.at(-1).at(-1);
  const toutes = [];
  const fil = (await max.get('/api/fil')).corps;
  toutes.push(...(Array.isArray(fil) ? fil : fil.activites || fil.elements || []));
  toutes.push(...((await max.get(`/api/membres/${lea.id}`)).corps.activites || []));
  assert.ok(toutes.length >= 1, 'au moins une sortie visible');
  for (const l of toutes) {
    assert.equal(l.nbSeries, 0, 'nbSeries doit être 0 pour un tiers');
    const m = Number(String(l.titre).match(/(\d+) m/)?.[1] ?? 0);
    for (const seg of l.apercu || []) for (const [lat, lon] of seg) {
      assert.ok(distanceM({ lat, lon }, depart) > m - 5 || m === 0, `aperçu trop près du départ (${m} m)`);
      assert.ok(distanceM({ lat, lon }, arrivee) > m - 5 || m === 0, `aperçu trop près de l'arrivée (${m} m)`);
    }
  }
});

test('sans carte visible : un tiers ne reçoit ni tracé, ni pauses, ni lacunes, ni aperçu', async () => {
  const a = await lea.post('/api/activites', { id: crypto.randomUUID(), trace: traceAvecPauseEtLacune(), titre: 'Sans carte (test)', source: 'gps', series: SERIES });
  const id = a.corps.id || a.corps.activite?.id;
  assert.equal((await lea.post(`/api/activites/${id}/publication`, { visibilite: 'abonnes', carteVisible: false })).statut, 200);
  const d = (await max.get(`/api/activites/${id}`)).corps;
  assert.deepEqual(d.trace, { segments: [], lacunes: [], pauses: [], interruptions: [] });
  assert.deepEqual(d.series, []);
  assert.equal(d.carteMasquee, true);
});

test('export GPX : réservé au propriétaire', async () => {
  const r = await fetch(`${base}/api/activites/${ids[1000]}/gpx`, { headers: { 'X-Runax': '1' } });
  assert.ok([401, 403].includes(r.status));
});
