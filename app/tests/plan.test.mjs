import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genererPlan, validerQuestionnaire, deplacerSeance, statutSeance, toutesSeances, cibleValidee, OBJECTIFS } from '../shared/plan.mjs';
import { jourSemaine } from '../shared/dates.mjs';

const base = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 5, 6], jourLong: 6, debut: '2026-12-01' };

test('questionnaire incomplet : aucun plan', () => {
  assert.throws(() => genererPlan({ objectif: '10k', debut: '2026-12-01' }), (e) => e.message === 'questionnaire_incomplet' && !!e.erreurs.niveau && !!e.erreurs.jours);
  assert.ok(validerQuestionnaire({ ...base, jours: [1] }).jours);
  assert.ok(validerQuestionnaire({ ...base, jourLong: 0 }).jourLong);
});

test('date trop proche ou trop lointaine refusée', () => {
  assert.match(validerQuestionnaire({ ...base, objectif: 'marathon', dateObjectif: '2027-01-10' }).dateObjectif, /au moins 12/);
  assert.ok(validerQuestionnaire({ ...base, dateObjectif: '2028-01-10' }).dateObjectif);
  assert.ok(validerQuestionnaire({ ...base, dateObjectif: '2026-11-01' }).dateObjectif);
});

test('plan 10 km avec date : se termine par la course, sans allure, en attente de validation', () => {
  const p = genererPlan({ ...base, dateObjectif: '2027-03-14' });
  assert.equal(p.semaines.length, 15);
  const derniere = toutesSeances(p).at(-1);
  assert.equal(derniere.type, 'competition');
  assert.equal(derniere.date, '2027-03-14');
  assert.equal(p.validation.statut, 'en_attente');
  assert.equal(p.cibles, null);
  assert.equal(JSON.stringify(p).includes('SecKm'), false);
  for (const s of toutesSeances(p)) {
    assert.ok(s.date >= base.debut);
    if (s.type !== 'competition') assert.ok(base.jours.includes(jourSemaine(s.date)), `${s.date} hors jours`);
  }
  assert.equal(p.semaines[1].seances.find((s) => jourSemaine(s.date) === 6).type, 'longue');
});

test('chaque objectif produit un plan cohérent', () => {
  for (const o of OBJECTIFS) {
    for (const niveau of ['debutant', 'intermediaire', 'avance']) {
      const p = genererPlan({ ...base, objectif: o.id, niveau, frequence: '1-2', plusLongueMin: 20, jours: [0, 2, 4, 5], jourLong: null });
      assert.equal(p.semaines.length, o.semaines, o.id);
      assert.ok(toutesSeances(p).length > 0);
      for (const s of toutesSeances(p)) assert.ok(s.etapes.length > 0 && s.dureeMin > 0, `${o.id} ${s.type}`);
      if (o.id === 'renfo') assert.ok(toutesSeances(p).every((s) => ['renforcement', 'mobilite'].includes(s.type)));
      if (o.id === 'recuperation') assert.ok(toutesSeances(p).every((s) => ['recuperation', 'mobilite'].includes(s.type)));
      if (niveau === 'debutant' && o.id === 'reprise') assert.ok(toutesSeances(p).every((s) => !['intervalles', 'tempo', 'cotes'].includes(s.type)));
    }
  }
});

test('déplacer une séance : règles', () => {
  const p = genererPlan(base);
  const s = toutesSeances(p).find((x) => x.date > '2026-12-07');
  const libre = '2026-12-09'; // mercredi semaine 2 : pas de séance
  const p2 = deplacerSeance(p, s.id, libre, '2026-12-01');
  const deplacee = toutesSeances(p2).find((x) => x.id === s.id);
  assert.equal(deplacee.date, libre);
  assert.equal(deplacee.deplaceeDe, s.date);
  assert.throws(() => deplacerSeance(p, s.id, '2026-11-30', '2026-12-01'), /passé/);
  assert.throws(() => deplacerSeance(p, s.id, '2027-06-01', '2026-12-01'), /période/);
  assert.throws(() => deplacerSeance(p, s.id, libre, '2026-12-01', true), /réalisée/);
  const autre = toutesSeances(p).find((x) => x.date > s.date);
  assert.throws(() => deplacerSeance(p, s.id, autre.date, '2026-12-01'), /déjà prévue/);
});

test('état des séances', () => {
  const p = genererPlan(base);
  const [a, b] = toutesSeances(p);
  assert.equal(statutSeance(a, [{ id: 'x', sport: 'course', jour: a.date }], '2026-12-20').statut, 'realisee');
  assert.equal(statutSeance(a, [{ id: 'x', sport: 'velo', jour: a.date }], '2026-12-20').statut, 'manquee');
  assert.equal(statutSeance(b, [], '2026-11-01').statut, 'prevue');
});

test('cible affichée seulement si validée', () => {
  const p = genererPlan(base);
  p.cibles = { facile: { minSecKm: 330, maxSecKm: 360 } };
  assert.equal(cibleValidee(p, 'facile'), null);
  p.validation = { statut: 'validee', par: 'Coach' };
  assert.deepEqual(cibleValidee(p, 'facile'), { minSecKm: 330, maxSecKm: 360 });
  assert.equal(cibleValidee(p, 'tempo'), null);
});
