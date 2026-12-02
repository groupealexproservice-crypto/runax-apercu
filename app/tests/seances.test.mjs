import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES_SEANCE, construireEtapes, creerGuidage, avancerGuidage, passerEtape, etatGuidage, totalEtapes, phraseEtape } from '../shared/seances.mjs';

test('les onze types de séance existent et produisent des étapes', () => {
  const ids = TYPES_SEANCE.map((t) => t.id);
  for (const id of ['facile', 'tempo', 'intervalles', 'cotes', 'longue', 'competition', 'piste', 'trail', 'renforcement', 'mobilite', 'recuperation']) assert.ok(ids.includes(id), id);
  for (const t of TYPES_SEANCE) assert.ok(construireEtapes(t.id).length > 0, t.id);
  assert.equal(JSON.stringify(TYPES_SEANCE.map((t) => construireEtapes(t.id))).includes('cible":{'), false);
});

test('intervalles : échauffement, répétitions, récupérations, retour au calme', () => {
  const e = construireEtapes('intervalles', { repetitions: 4, effortS: 60, recupS: 90 });
  assert.equal(e[0].nature, 'echauffement');
  assert.equal(e.filter((x) => x.nature === 'effort').length, 4);
  assert.equal(e.filter((x) => x.nature === 'recuperation').length, 3);
  assert.equal(e.at(-1).nature, 'retour');
  assert.equal(totalEtapes(e).dureeS, 15 * 60 + 4 * 60 + 3 * 90 + 10 * 60);
});

test('guidage par la durée et la distance', () => {
  const g = creerGuidage([{ mesure: 'duree', valeur: 60, libelle: 'A' }, { mesure: 'distance', valeur: 400, libelle: 'B' }, { mesure: 'duree', valeur: 30, libelle: 'C' }]);
  assert.deepEqual(avancerGuidage(g, 30000, 50), []);
  assert.equal(etatGuidage(g, 30000, 50).reste, 30);
  const ev = avancerGuidage(g, 61000, 200);
  assert.equal(ev[0].index, 1);
  assert.equal(etatGuidage(g, 70000, 300).reste, 300);
  avancerGuidage(g, 120000, 600);
  assert.equal(g.index, 2);
  assert.deepEqual(passerEtape(g, 125000, 610), [{ type: 'fin' }]);
  assert.equal(g.termine, true);
});

test('distance inconnue (sans GPS) : l’étape en distance attend', () => {
  const g = creerGuidage([{ mesure: 'distance', valeur: 400, libelle: 'B' }]);
  assert.deepEqual(avancerGuidage(g, 999999, null), []);
  assert.equal(etatGuidage(g, 1000, null).reste, null);
});

test('phrase vocale', () => {
  assert.equal(phraseEtape({ libelle: 'Effort', mesure: 'duree', valeur: 90, consigne: 'Vite.', nature: 'effort', repetition: { n: 2, total: 6 } }), 'Effort 2 sur 6 : 1 minute 30. Vite.');
});
