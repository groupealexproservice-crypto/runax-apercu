// Import des fichiers de montre .FIT : positions, altitude, sport, horodatages compressés, pauses, refus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireFit, ecrireFitEssai } from '../shared/fit.mjs';
import { gpxVersTrace } from '../shared/gpx.mjs';
import { resumer } from '../shared/track.mjs';

const t0 = Date.parse('2026-11-28T13:00:00Z');
const ligne = (n, { pas = 1000, depart = t0, lat0 = 45.5 } = {}) => Array.from({ length: n }, (_, i) => ({ t: depart + i * pas, lat: lat0 + i * 3 / 111320, lon: -73.6, alt: 30 + i * 0.05 }));

test('FIT : course de 10 minutes relue avec positions, altitude et sport, puis convertie en sortie', () => {
  const fit = lireFit(ecrireFitEssai({ points: ligne(601) }));
  assert.equal(fit.sport, 'course');
  assert.equal(fit.segments.length, 1);
  assert.equal(fit.segments[0].length, 601);
  assert.ok(Math.abs(fit.segments[0][0].lat - 45.5) < 1e-6);
  assert.ok(Math.abs(fit.segments[0][600].alt - 60) < 0.3);
  const trace = gpxVersTrace(fit, fit.sport);
  const r = resumer({ ...trace, candidats: [] });
  assert.ok(Math.abs(r.distanceM - 1800) < 15, `${r.distanceM}`);
  assert.equal(r.dureeMs, 600000);
});

test('FIT : horodatages compressés, trail et vélo, pause longue = nouveau segment', () => {
  const pts = [...ligne(60), ...ligne(60, { depart: t0 + 10 * 60000, lat0: 45.51 })];
  const fit = lireFit(ecrireFitEssai({ points: pts, compresser: true }));
  assert.equal(fit.segments.length, 2, 'pause de 9 minutes');
  assert.equal(fit.segments[0][59].t, t0 + 59000, 'instant reconstitué depuis l’en-tête compressé');
  assert.equal(lireFit(ecrireFitEssai({ points: ligne(10), sport: 1, sousSport: 3 })).sport, 'trail');
  assert.equal(lireFit(ecrireFitEssai({ points: ligne(10), sport: 2 })).sport, 'velo');
  assert.equal(lireFit(ecrireFitEssai({ points: ligne(10), sport: 5 })).sport, null, 'natation : sport à choisir');
});

test('FIT : fichiers refusés avec un message clair', () => {
  assert.throws(() => lireFit(new TextEncoder().encode('<gpx></gpx> pas un fit')), /pas un fichier FIT/);
  assert.throws(() => lireFit(ecrireFitEssai({ points: [] })), /Aucune position GPS/);
  const tronque = ecrireFitEssai({ points: ligne(20) }).slice(0, 60);
  assert.throws(() => lireFit(tronque), /tronqué|illisible/);
});
