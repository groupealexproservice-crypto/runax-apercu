import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../shared/track.mjs';
import { courseFictive, M_PAR_DEG_LAT } from './aides.mjs';

test('distance et temps d’une course régulière', () => {
  const r = T.resumer(courseFictive({ secondes: 600, vitesse: 3 }));
  assert.ok(Math.abs(r.distanceM - 1800) < 15, `distance ${r.distanceM}`);
  assert.equal(r.dureeMs, 600000);
  assert.ok(Math.abs(r.allureSecKm - 333.3) < 3);
  assert.equal(r.complet, true);
  assert.equal(r.kilometres.length, 2);
  assert.equal(r.kilometres[1].partiel, true);
});

test('la pause n’est comptée ni en temps ni en distance', () => {
  const tr = courseFictive({ secondes: 600, vitesse: 3, sauter: (s) => s > 200 && s <= 260, actions: { 200: (t, ms) => T.pause(t, ms), 260: (t, ms) => T.reprendre(t, ms) } });
  const r = T.resumer(tr);
  assert.equal(r.dureeMs, 540000);
  assert.equal(r.pausesMs, 60000);
  assert.ok(r.distanceM < 1800 - 170, `distance ${r.distanceM}`);
  assert.equal(tr.segments.length, 2);
});

test('une lacune de signal coupe le segment et n’est pas comptée', () => {
  const tr = courseFictive({ secondes: 600, sauter: (s) => s > 300 && s <= 340 });
  const r = T.resumer(tr);
  assert.equal(r.lacunes.nb, 1);
  assert.equal(tr.segments.length, 2);
  assert.ok(r.distanceM < 1800 - 100);
  assert.ok(r.lacunes.ecartM > 100);
});

test('positions imprécises rejetées', () => {
  const tr = T.creerTrace('course', 0);
  assert.equal(T.ajouterPosition(tr, { t: 1000, lat: 45, lon: -73, acc: 80 }), 'imprecis');
  assert.equal(tr.rejets.precision, 1);
  assert.equal(T.nombrePoints(tr), 0);
});

test('un saut GPS isolé est rejeté', () => {
  const tr = T.creerTrace('course', 0);
  T.ajouterPosition(tr, { t: 1000, lat: 45, lon: -73, acc: 5 });
  T.ajouterPosition(tr, { t: 2000, lat: 45 + 3 / M_PAR_DEG_LAT, lon: -73, acc: 5 });
  assert.equal(T.ajouterPosition(tr, { t: 3000, lat: 45.01, lon: -73, acc: 5 }), 'saut');
  assert.equal(T.ajouterPosition(tr, { t: 4000, lat: 45 + 9 / M_PAR_DEG_LAT, lon: -73, acc: 5 }), 'ok');
  assert.equal(tr.rejets.saut, 1);
});

test('trois positions cohérentes après un saut ouvrent un nouveau segment', () => {
  const tr = T.creerTrace('course', 0);
  T.ajouterPosition(tr, { t: 1000, lat: 45, lon: -73, acc: 5 });
  for (let i = 0; i < 3; i++) T.ajouterPosition(tr, { t: 2000 + i * 1000, lat: 45.01 + (i * 3) / M_PAR_DEG_LAT, lon: -73, acc: 5 });
  assert.equal(tr.segments.length, 2);
  assert.equal(tr.lacunes[0].raison, 'saut');
});

test('l’immobilité ne crée pas de lacune ni de distance', () => {
  const tr = T.creerTrace('course', 0);
  for (let s = 1; s <= 60; s++) T.ajouterPosition(tr, { t: s * 1000, lat: 45, lon: -73, acc: 5 });
  T.ajouterPosition(tr, { t: 61000, lat: 45 + 3 / M_PAR_DEG_LAT, lon: -73, acc: 5 });
  assert.equal(tr.lacunes.length, 0);
  assert.ok(T.mesures(tr, 61000).distanceM < 4);
});

test('tours et tronçon final « Fin »', () => {
  const tr = courseFictive({ secondes: 300, actions: { 100: (t, ms) => T.tour(t, ms), 200: (t, ms) => T.tour(t, ms) } });
  const r = T.resumer(tr);
  assert.equal(r.tours.length, 3);
  assert.equal(r.tours[2].fin, true);
  assert.ok(Math.abs(r.tours[0].dureeMs - 100000) < 10);
});

test('meilleurs efforts : jamais à travers une lacune', () => {
  const continu = T.resumer(courseFictive({ secondes: 1200, vitesse: 3 }));
  assert.ok(continu.efforts[1000] > 330000 && continu.efforts[1000] < 336000);
  const coupe = T.resumer(courseFictive({ secondes: 1200, vitesse: 3, sauter: (s) => s % 300 > 270 }));
  assert.equal(coupe.efforts[1000], undefined);
  assert.ok(coupe.efforts[400]);
});

test('le vélo n’a pas de records de course', () => {
  const r = T.resumer(courseFictive({ secondes: 600, vitesse: 8, sport: 'velo' }));
  assert.deepEqual(r.efforts, {});
});

test('sortie incomplète : trop courte ou interrompue', () => {
  const court = T.resumer(courseFictive({ secondes: 40 }));
  assert.equal(court.complet, false);
  const tr = courseFictive({ secondes: 600 });
  T.noterInterruption(tr, tr.debut + 100000, tr.debut + 160000, 'arriere-plan');
  const r = T.resumer(tr);
  assert.equal(r.complet, false);
  assert.match(r.raisons.join(' '), /interrompue/);
});

test('allure récente : rien sous 20 s de mesure', () => {
  const tr = T.creerTrace('course', 0);
  for (let s = 1; s <= 10; s++) T.ajouterPosition(tr, { t: s * 1000, lat: 45 + (3 * s) / M_PAR_DEG_LAT, lon: -73, acc: 5 });
  assert.equal(T.allureRecente(tr, 10000), null);
  for (let s = 11; s <= 60; s++) T.ajouterPosition(tr, { t: s * 1000, lat: 45 + (3 * s) / M_PAR_DEG_LAT, lon: -73, acc: 5 });
  assert.ok(Math.abs(T.allureRecente(tr, 60000) - 333.3) < 5);
  assert.equal(T.allureRecente(tr, 80000), null);
});

test('qualité du signal', () => {
  assert.equal(T.qualiteSignal(5, 1000), 'excellent');
  assert.equal(T.qualiteSignal(15, 1000), 'bon');
  assert.equal(T.qualiteSignal(40, 1000), 'faible');
  assert.equal(T.qualiteSignal(80, 1000), 'insuffisant');
  assert.equal(T.qualiteSignal(5, 20000), 'perdu');
  assert.equal(T.qualiteSignal(null, null), 'aucun');
});

test('validerTrace refuse les données incohérentes', () => {
  const tr = courseFictive({ secondes: 120 });
  assert.doesNotThrow(() => T.validerTrace(JSON.parse(JSON.stringify(tr))));
  assert.throws(() => T.validerTrace({ ...tr, sport: 'nage' }), /Sport/);
  assert.throws(() => T.validerTrace({ ...tr, fin: tr.debut - 1 }), /Horaires/);
  const desordre = JSON.parse(JSON.stringify(tr));
  desordre.segments[0].reverse();
  assert.throws(() => T.validerTrace(desordre), /désordre/);
  const hors = JSON.parse(JSON.stringify(tr));
  hors.segments[0][0].lat = 120;
  assert.throws(() => T.validerTrace(hors), /invalide/);
});

test('sans GPS : seule la durée est mesurée', () => {
  const tr = T.creerTrace('course', 0, { gps: false });
  assert.equal(T.ajouterPosition(tr, { t: 1000, lat: 45, lon: -73, acc: 5 }), 'ignore');
  T.terminer(tr, 1800000);
  const r = T.resumer(tr);
  assert.equal(r.distanceM, null);
  assert.equal(r.dureeMs, 1800000);
});
