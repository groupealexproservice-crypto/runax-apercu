import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireGpx, ecrireGpx, gpxVersTrace } from '../shared/gpx.mjs';
import { resumer, validerTrace } from '../shared/track.mjs';
import { courseFictive } from './aides.mjs';

test('aller-retour GPX', () => {
  const tr = courseFictive({ secondes: 300 });
  const texte = ecrireGpx({ titre: 'Essai <fictif>', sport: 'course', segments: tr.segments });
  assert.match(texte, /Essai &lt;fictif&gt;/);
  const g = lireGpx(texte);
  assert.equal(g.segments.flat().length, tr.segments.flat().length);
  const t2 = validerTrace(gpxVersTrace(g, 'course'));
  assert.ok(Math.abs(resumer(t2).distanceM - resumer(tr).distanceM) < 2);
});

test('GPX sans horodatage : parcours possible, sortie impossible', () => {
  const g = lireGpx('<gpx><trk><trkseg><trkpt lat="45" lon="-73"/><trkpt lat="45.001" lon="-73"/></trkseg></trk></gpx>');
  assert.equal(g.segments[0].length, 2);
  assert.throws(() => gpxVersTrace(g, 'course'), /horodatage/);
});

test('fichiers invalides', () => {
  assert.throws(() => lireGpx('bonjour'), /GPX/);
  assert.throws(() => lireGpx('<gpx></gpx>'), /Aucun point/);
});
