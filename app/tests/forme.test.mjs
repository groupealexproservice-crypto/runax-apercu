import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profilForme, evaluerObjectif, lireTemps, verifierPerformance, tempsPredit, indiceForme } from '../shared/forme.mjs';
import { genererPlan, toutesSeances, allureReference, cibleValidee, SEMAINES_MAX } from '../shared/plan.mjs';
import { construireEtapes, totalEtapes } from '../shared/seances.mjs';
import { decouperPhases } from '../shared/bibliotheque.mjs';
import { jourSemaine } from '../shared/dates.mjs';

test('indice de forme et prédictions conformes aux formules publiées', () => {
  // 5 km en 19:57 correspond à un indice de 50 ; le 10 km prédit est d'environ 41:20.
  const p = profilForme({ distanceM: 5000, tempsS: 19 * 60 + 57 });
  assert.ok(Math.abs(p.indice - 50) < 0.2, String(p.indice));
  const dix = p.predictions.find((x) => x.id === '10000').tempsS;
  assert.ok(Math.abs(dix - (41 * 60 + 21)) < 15, String(dix));
  // Cohérence aller-retour : le temps prédit sur la distance de référence redonne la performance.
  assert.ok(Math.abs(tempsPredit(indiceForme(10000, 3600), 10000) - 3600) <= 2);
  // Les zones vont de la plus lente à la plus rapide.
  const z = p.zones.map((x) => x.minSecKm);
  for (let i = 1; i < z.length; i++) assert.ok(z[i] < z[i - 1]);
  assert.match(p.mention, /non validée/);
});

test('performances invalides refusées', () => {
  assert.ok(verifierPerformance({ distanceM: 400, tempsS: 60 }));
  assert.ok(verifierPerformance({ distanceM: 10000, tempsS: 600 }));
  assert.equal(verifierPerformance({ distanceM: 10000, tempsS: 3600 }), null);
  assert.equal(lireTemps('1h05'), 3900);
  assert.equal(lireTemps('52:10'), 3130);
  assert.equal(lireTemps('1:02:30'), 3750);
  assert.ok(Number.isNaN(lireTemps('12:75')));
});

test('objectif de temps : réaliste ou ambitieux selon la durée', () => {
  const f = profilForme({ distanceM: 10000, tempsS: 3600 });
  assert.equal(evaluerObjectif(f, { distanceM: 10000, tempsS: 3700 }, 12).niveau, 'atteint');
  assert.equal(evaluerObjectif(f, { distanceM: 10000, tempsS: 3000 }, 52).niveau, 'atteignable');
  assert.equal(evaluerObjectif(f, { distanceM: 10000, tempsS: 3000 }, 8).niveau, 'tres-ambitieux');
});

const annee = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-02', duree: 'annee' };

test('plan 5 km sur un an à 3 créneaux : programme de référence du cahier, durées vérifiées', () => {
  const p = genererPlan({ ...annee, performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 28 * 60, renfo: true, creneaux: { 1: 45, 3: 35, 6: 60 } });
  assert.equal(p.semaines.length, SEMAINES_MAX);
  assert.equal(p.modele, '5k-52-3');
  assert.match(p.bibliotheque.mention, /à relire par un entraîneur qualifié/);
  const phases = p.semaines.map((s) => s.phase);
  for (const ph of ['fondation', 'developpement', 'specifique', 'recuperation', 'affutage']) assert.ok(phases.includes(ph), ph);
  // Trois sorties au plus chaque semaine, uniquement sur les jours choisis.
  for (const sem of p.semaines) {
    assert.ok(sem.seances.length <= 3, `semaine ${sem.numero}`);
    for (const s of sem.seances) assert.ok(annee.jours.includes(jourSemaine(s.date)), s.date);
  }
  const toutes = toutesSeances(p);
  // Semaine 35 : 5 × 400 m SP, 37:12 au repère 28:00 ; le créneau de 35 min ramène à 4 fractions (33:28).
  const s35 = p.semaines[34].seances.find((s) => s.cle === 'specifique-5k');
  assert.equal(s35.params.repetitions, 4);
  assert.equal(s35.dureeEstimeeS, 2008);
  assert.match(s35.ajustement, /4 fractions au lieu de 5/);
  assert.ok(toutes.every((s) => !s.dureeEstimeeS || s.dureeEstimeeS <= ({ 1: 45, 3: 35, 6: 60 }[jourSemaine(s.date)]) * 60 || s.depasse));
  assert.ok(toutes.some((s) => s.cle === 'pyramide'));
  assert.ok(toutes.some((s) => s.etapes.some((e) => e.optionnel)), 'renforcement en option dans un footing');
  // Repères : observée 6:00/km et 10 km/h ; objectif 5:36/km ; aucune cible validée.
  assert.equal(p.reperes.observee.allureSecKm, 360);
  assert.equal(p.reperes.observee.vitesseKmh, 10);
  assert.equal(p.reperes.objectif.allureSecKm, 336);
  assert.equal(p.cibles, null);
  assert.equal(cibleValidee(p, 'intervalles'), null);
  assert.equal(allureReference(p, s35).statut, 'indicative');
  assert.equal(toutes.at(-1).type, 'competition');
});

test('objectif 5 km en 32 min : 6:24 /km ; sans repère, séances en temps', () => {
  const p = genererPlan({ ...annee, objectifTemps: 32 * 60 });
  assert.equal(p.reperes.objectif.allureSecKm, 384);
  assert.equal(p.reperes.observee, null);
  // Avec un chrono visé, les fractions en distance s'estiment à l'allure de l'objectif.
  const s400 = p.semaines[33].seances.find((s) => s.cle === 'specifique-5k');
  assert.equal(s400.allureCalculSecKm, 384);
  const sansObjectif = genererPlan(annee);
  const t400 = sansObjectif.semaines[33].seances.find((s) => s.cle === 'specifique-5k');
  assert.equal(t400.variante, 'temps');
  assert.equal(t400.params.effortS, 120);
  assert.ok(!t400.etapes.some((e) => e.mesure === 'distance'));
});

test('plan générique long : phases, semaines allégées, progression maîtrisée', () => {
  const p = genererPlan({ ...annee, jours: [1, 3, 5, 6], renfo: true });
  assert.equal(p.semaines.length, SEMAINES_MAX);
  const normales = p.semaines.slice(1).filter((s) => s.phase !== 'recuperation');
  for (let i = 1; i < normales.length; i++) {
    const a = normales[i - 1].volumeMin, b = normales[i].volumeMin;
    assert.ok(b <= a * 1.12 + 15, `semaine ${normales[i].numero} : ${a} → ${b}`);
  }
  for (const s of p.semaines.filter((x) => x.phase === 'recuperation')) assert.ok(s.volumeMin < p.semaines[s.numero - 2].volumeMin, `semaine ${s.numero}`);
  assert.ok(toutesSeances(p).some((s) => s.cle === 'pyramide'));
});

test('plan avec course dans 40 semaines : affûtage final, course le jour J', () => {
  const p = genererPlan({ ...annee, objectif: 'semi', duree: 'auto', dateObjectif: '2027-09-05' });
  assert.ok(p.semaines.length > 24);
  assert.equal(p.semaines.at(-1).phase, 'affutage');
  assert.equal(toutesSeances(p).at(-1).type, 'competition');
  assert.ok(toutesSeances(p).some((s) => s.cle === 'longue-progressive'));
});

test('séances clés : pyramides et variantes guidables', () => {
  const pyr = construireEtapes('intervalles', { pyramide: [60, 120, 180, 120, 60] });
  assert.deepEqual(pyr.filter((e) => e.nature === 'effort').map((e) => e.valeur), [60, 120, 180, 120, 60]);
  const piste = construireEtapes('piste', { pyramideM: [200, 400, 600, 400, 200] });
  assert.equal(piste.filter((e) => e.mesure === 'distance').length, 5);
  const renfo = construireEtapes('renforcement', { programme: 'pyramide' });
  assert.ok(totalEtapes(renfo).dureeS > 600);
  const longue = construireEtapes('longue', { dureeMin: 90, finMin: 30, finLibelle: 'Allure marathon' });
  assert.equal(longue.length, 2);
  assert.equal(totalEtapes(longue).dureeS, 90 * 60);
  const ph = decouperPhases('marathon', 52, true);
  assert.deepEqual(ph.slice(-3).map((x) => x.phase), ['affutage', 'affutage', 'affutage']);
});
