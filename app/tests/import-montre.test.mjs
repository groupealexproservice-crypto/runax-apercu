// Import et export de fichiers de montre : FIT (binaire), GPX, TCX. Fichiers FABRIQUÉS dans le test
// (aucun fichier de montre réel n'est versionné) ; les cas binaires difficiles sont construits octet par octet.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lireFit, ecrireFit, crcFit, estFit } from '../shared/fit.mjs';
import { lireFichierMontre, versTraceImport, lireTcx } from '../shared/import-montre.mjs';
import { lireGpx, ecrireGpx } from '../shared/gpx.mjs';
import * as T from '../shared/track.mjs';
import { creerApp } from '../server/app.mjs';
import { simuler } from './simulation-gps.mjs';

const EPOQUE = 631065600;
const enc = new TextEncoder();

/** Trace de référence : sortie simulée avec deux pauses et une FC. */
function traceReference() {
  const sim = simuler({ graine: 21, sigmaBlanc: 0.8, sigmaLent: 3 });
  const tr = T.creerTrace('course', sim.debut);
  sim.positions.forEach((p, i) => {
    if (i === 400) T.pause(tr, p.t);
    if (i === 460) T.reprendre(tr, p.t);
    if (i === 1000) T.pause(tr, p.t);
    if (i === 1030) T.reprendre(tr, p.t);
    T.ajouterPosition(tr, p);
    T.ajouterFc(tr, p.t, 130 + (i % 20));
  });
  T.terminer(tr, sim.fin);
  const { candidats, dernierBonT, dernierFix, ...envoi } = tr;
  return T.validerTrace(envoi);
}

/** Fichier FIT minimal construit à la main : en-tête 12 octets, données, CRC. */
function fitBrut(donnees) {
  const d = Uint8Array.from(donnees);
  const out = new Uint8Array(12 + d.length + 2);
  const dv = new DataView(out.buffer);
  out[0] = 12; out[1] = 0x10; dv.setUint16(2, 2093, true); dv.setUint32(4, d.length, true);
  out.set([0x2E, 0x46, 0x49, 0x54], 8);
  out.set(d, 12);
  dv.setUint16(12 + d.length, crcFit(out, 0, 12 + d.length), true);
  return out;
}
const u32be = (v) => [(v >>> 24) & 0xFF, (v >>> 16) & 0xFF, (v >>> 8) & 0xFF, v & 0xFF];
const s32be = (v) => u32be(v >>> 0);
const semi = (deg) => Math.round(deg / (180 / 2 ** 31));

test('FIT : écriture puis lecture, distance, pauses et FC conservées', () => {
  const tr = traceReference();
  const r0 = T.resumer(tr);
  const fichier = ecrireFit(tr, r0);
  assert.ok(estFit(fichier));
  assert.equal(crcFit(fichier), 0, 'CRC de fichier valide');
  const lu = lireFichierMontre(fichier, 'sortie.fit');
  assert.equal(lu.format, 'fit');
  assert.equal(lu.sport, 'course');
  assert.equal(lu.pauses.length, 2);
  const tr2 = T.validerTrace(versTraceImport(lu, 'course'));
  const r2 = T.resumer(tr2);
  assert.ok(Math.abs(r2.distanceM - r0.distanceM) / r0.distanceM < 0.002, `${r2.distanceM} contre ${r0.distanceM}`);
  assert.ok(Math.abs(r2.dureeMs - r0.dureeMs) <= 3000, 'temps de chrono à la seconde près');
  assert.equal(r2.fc.max, r0.fc.max);
  assert.ok(Math.abs(r2.fc.moy - r0.fc.moy) <= 1);
});

test('FIT fabriqué : définition gros-boutiste, horodatages compressés, champ développeur', () => {
  const ts = Math.round(Date.UTC(2026, 10, 1, 12) / 1000) - EPOQUE;
  const def = [0x60, 0, 1, 0, 20, 4, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 3, 1, 0x02, 1, 0, 2, 0]; // + 1 champ développeur de 2 octets
  const pt = (lat, lon, fc) => [...s32be(semi(lat)), ...s32be(semi(lon)), fc, 0xAA, 0xBB];
  const donnees = [
    ...def,
    0x00, ...u32be(ts), ...pt(45.5, -73.6, 120),
    // Définition compressée : même message sans horodatage (local 1).
    0x61, 0, 1, 0, 20, 3, 0, 4, 0x85, 1, 4, 0x85, 3, 1, 0x02, 1, 0, 2, 0,
    0x80 | (1 << 5) | ((ts + 1) & 0x1F), ...pt(45.50001, -73.6, 121),
    0x80 | (1 << 5) | ((ts + 2) & 0x1F), ...pt(45.50002, -73.6, 122),
  ];
  const f = lireFit(fitBrut(donnees));
  assert.equal(f.points.length, 3);
  assert.deepEqual(f.points.map((p) => p.t), [ts, ts + 1, ts + 2].map((x) => (x + EPOQUE) * 1000));
  assert.ok(Math.abs(f.points[1].lat - 45.50001) < 1e-6 && Math.abs(f.points[0].lon + 73.6) < 1e-6);
  assert.deepEqual(f.points.map((p) => p.fc), [120, 121, 122]);
});

test('FIT : fichiers enchaînés lus en entier ; abîmé, tronqué ou étranger refusés', () => {
  const tr = traceReference();
  const a = ecrireFit(tr, T.resumer(tr));
  const chaine = new Uint8Array(a.length * 2); chaine.set(a, 0); chaine.set(a, a.length);
  assert.equal(lireFit(chaine).points.length, lireFit(a).points.length * 2);
  const abime = a.slice(); abime[200] ^= 0xFF;
  assert.throws(() => lireFit(abime), /somme de contrôle/);
  assert.throws(() => lireFit(a.slice(0, 300)), /tronqué|abîmé/);
  assert.throws(() => lireFit(enc.encode('bonjour, pas un FIT')), /pas un fichier FIT/);
  assert.throws(() => lireFichierMontre(enc.encode('%PDF-1.4 ...'), 'x.pdf'), /Format non reconnu/);
});

test('TCX : points, altitude, FC et sport', () => {
  const tcx = `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>2026-11-01T12:00:00Z</Id><Lap StartTime="2026-11-01T12:00:00Z"><Track>
    ${[0, 1, 2, 3].map((i) => `<Trackpoint><Time>2026-11-01T12:00:0${i}Z</Time><Position><LatitudeDegrees>${45.5 + i * 3e-5}</LatitudeDegrees><LongitudeDegrees>-73.6</LongitudeDegrees></Position><AltitudeMeters>${30 + i}</AltitudeMeters><HeartRateBpm><Value>${140 + i}</Value></HeartRateBpm></Trackpoint>`).join('')}
    <Trackpoint><Time>2026-11-01T12:00:05Z</Time><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
  const t = lireTcx(tcx);
  assert.equal(t.sport, 'course');
  assert.equal(t.segments[0].length, 4);
  assert.equal(t.fc.length, 5);
  const lu = lireFichierMontre(enc.encode(tcx), 'sortie.tcx');
  const tr = T.validerTrace(versTraceImport(lu, lu.sport));
  assert.equal(tr.fc.length, 5);
  assert.equal(tr.segments[0][3].alt, 33);
});

test('GPX : FC en extension Garmin lue, puis réécrite à l’export', () => {
  const tr = traceReference();
  const gpx = ecrireGpx({ titre: 'Sortie fictive', sport: 'course', segments: tr.segments, fc: tr.fc });
  assert.match(gpx, /<gpxtpx:hr>\d+<\/gpxtpx:hr>/);
  const g = lireGpx(gpx);
  assert.ok(g.segments[0][0].fc >= 130);
  const lu = lireFichierMontre(enc.encode(gpx), 'x.gpx');
  assert.equal(lu.format, 'gpx');
  assert.ok(lu.fc.length > 1000);
  const r = T.resumer(T.validerTrace(versTraceImport(lu, 'course')));
  assert.ok(r.fc && r.fc.max <= 149);
});

test('import : trace trop longue réduite sous 60 000 points, séance sans GPS gardée avec sa FC', () => {
  const t0 = Date.UTC(2026, 10, 1, 6);
  const pts = Array.from({ length: 70000 }, (_, i) => ({ t: t0 + i * 1000, lat: 45.5 + i * 2e-5, lon: -73.6 }));
  const tr = T.validerTrace(versTraceImport({ segments: [pts], fc: [], pauses: [] }, 'velo'));
  assert.ok(T.nombrePoints(tr) <= 60000);
  const fcSeule = T.validerTrace(versTraceImport({ segments: [], fc: Array.from({ length: 600 }, (_, i) => [t0 + i * 1000, 100 + (i % 30)]), pauses: [] }, 'renforcement'));
  assert.equal(fcSeule.gps, false);
  assert.equal(T.resumer(fcSeule).dureeMs, 599000);
  assert.throws(() => versTraceImport({ segments: [], fc: [], pauses: [] }, 'course'), /ni trace GPS|Pas assez/);
});

// --- Serveur : enregistrement d'une sortie importée, export FIT et GPX réservé au propriétaire ---------
let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-import-'));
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
    const type = r.headers.get('content-type') || '';
    return { statut: r.status, type, corps: type.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()) };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}) };
}
async function compte(nom, courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  return c;
}

test('API : sortie importée d’un FIT (source « fit »), export FIT relisible, export interdit aux autres', async () => {
  const a = await compte('Import Test', 'import@exemple.test');
  const b = await compte('Autre Test', 'autre-import@exemple.test');
  const tr = traceReference();
  const lu = lireFichierMontre(ecrireFit(tr, T.resumer(tr)), 'montre.fit');
  const r = await a.post('/api/activites', { id: crypto.randomUUID(), trace: versTraceImport(lu, 'course'), source: 'fit', titre: 'Sortie de montre fictive' });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  assert.equal(r.corps.activite.source, 'fit');
  const id = r.corps.activite.id;
  const fit = await a.get(`/api/activites/${id}/fit`);
  assert.equal(fit.statut, 200);
  assert.equal(fit.type, 'application/vnd.ant.fit');
  const relu = lireFit(fit.corps);
  assert.equal(relu.points.filter((p) => p.lat != null).length, T.nombrePoints(T.validerTrace(versTraceImport(lu, 'course'))));
  const gpx = await a.get(`/api/activites/${id}/gpx`);
  assert.equal(gpx.statut, 200);
  assert.notEqual((await b.get(`/api/activites/${id}/fit`)).statut, 200);
});
