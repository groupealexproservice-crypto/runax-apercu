import { test } from 'node:test';
import assert from 'node:assert/strict';
import { masquer, apercu } from '../shared/confidentialite.mjs';
import { distanceM } from '../shared/geo.mjs';
import { courseFictive } from './aides.mjs';

test('aucun point à moins du rayon du départ ou de l’arrivée', () => {
  const tr = courseFictive({ secondes: 600 });
  const dep = tr.segments[0][0], der = tr.segments.at(-1).at(-1);
  const m = masquer(tr.segments, 200);
  for (const p of m.flat()) {
    assert.ok(distanceM(p, dep) > 200);
    assert.ok(distanceM(p, der) > 200);
  }
  assert.ok(m.flat().length > 0);
});

test('rayon 0 : rien n’est retiré', () => {
  const tr = courseFictive({ secondes: 100 });
  assert.equal(masquer(tr.segments, 0).flat().length, tr.segments.flat().length);
});

test('boucle entièrement dans le rayon : plus rien n’est montré', () => {
  const tr = courseFictive({ secondes: 50, vitesse: 1 });
  assert.equal(masquer(tr.segments, 500).length, 0);
});

test('aperçu réduit et arrondi', () => {
  const tr = courseFictive({ secondes: 600 });
  const a = apercu(tr.segments, 50);
  assert.ok(a.flat().length <= 52);
  assert.ok(a[0][0][0].toString().split('.')[1].length <= 5);
});
