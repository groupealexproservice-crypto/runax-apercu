import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodes, evolution, records, totaux } from '../shared/stats.mjs';

const a = (id, jour, distanceM, dureeMs, extra = {}) => ({ id, titre: id, sport: 'course', jour, debut: Date.parse(jour), distanceM, dureeMs, complet: true, efforts: {}, ...extra });

test('périodes : distance null quand rien n’est mesuré', () => {
  const p = periodes([a('x', '2026-11-30', 5000, 1800000)], 'semaine', 3, '2026-12-02');
  assert.equal(p.length, 3);
  assert.equal(p[0].distanceM, null);
  assert.equal(p[2].distanceM, 5000);
  assert.equal(p[2].enCours, true);
  const sansGps = periodes([a('y', '2026-11-30', null, 1800000)], 'semaine', 1, '2026-12-02');
  assert.equal(sansGps[0].distanceM, null);
  assert.equal(sansGps[0].dureeMs, 1800000);
});

test('mois : douze derniers mois', () => {
  const p = periodes([a('x', '2026-01-15', 1000, 1)], 'mois', 12, '2026-12-01');
  assert.equal(p[0].debut, '2026-01-01');
  assert.equal(p[0].distanceM, 1000);
  assert.equal(p[11].fin, '2026-12-31');
});

test('évolution seulement entre deux périodes complètes mesurées', () => {
  const p = periodes([a('x', '2026-11-16', 10000, 1), a('y', '2026-11-23', 12000, 1)], 'semaine', 3, '2026-12-01');
  const e = evolution(p);
  assert.equal(e.ecartM, 2000);
  assert.equal(evolution(periodes([], 'semaine', 3, '2026-12-01')), null);
});

test('records : sorties complètes de course seulement', () => {
  const r = records([
    a('bon', '2026-11-01', 5000, 1500000, { efforts: { 1000: 280000 } }),
    a('incomplet', '2026-11-02', 5000, 1400000, { complet: false, efforts: { 1000: 200000 } }),
    a('velo', '2026-11-03', 20000, 2400000, { sport: 'velo', efforts: { 1000: 90000 } }),
  ]);
  assert.equal(r.efforts.find((e) => e.distanceM === 1000).activiteId, 'bon');
  assert.equal(r.plusLongue.id, 'velo');
});

test('totaux et série de semaines', () => {
  const t = totaux([a('1', '2026-11-30', 1000, 1), a('2', '2026-11-24', 1000, 1), a('3', '2026-11-10', 1000, 1)], '2026-12-01');
  assert.equal(t.serieSemaines, 2);
  assert.equal(t.distanceM, 3000);
});
