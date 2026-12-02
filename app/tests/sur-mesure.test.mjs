// Plan sur mesure : assiduité, ressenti visé, jours réels, changement de jour, performance récente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genererPlan, toutesSeances, jourSemaine } from '../shared/plan.mjs';
import {
  ecartRessenti, assiduiteSemaines, ressentiParType, joursReels, changerJours, performanceRecente, appliquerPerformance, signauxRessenti, suiviPlan,
} from '../shared/sur-mesure.mjs';
import { ajouterJours } from '../shared/dates.mjs';
import { recalculerFutur } from '../shared/recalcul.mjs';

// Mardi, jeudi, dimanche ; performance déclarée : 10 km en 60 min.
const q = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-10-05', duree: 'annee', objectifTemps: 3300, performance: { distanceM: 10000, tempsS: 3600 } };
const AUJ = '2026-11-18'; // mercredi
const plan = genererPlan(q, 'p');

let n = 0;
const sortie = (jour, extra = {}) => ({ id: `a${++n}`, sport: 'course', jour, dureeMs: 45 * 60000, complet: true, source: 'gps', effort: null, ...extra });

/** Historique : mardis manqués, autres séances faites le jour prévu, sorties libres le mercredi. */
function historique({ effortFacile = 7, effortLongue = 4, mardis = false } = {}) {
  const acts = [];
  for (const s of toutesSeances(plan)) {
    if (s.date >= AUJ || s.type === 'competition') continue;
    if (!mardis && jourSemaine(s.date) === 1) continue; // mardi manqué
    const effort = s.type === 'facile' ? effortFacile : s.type === 'longue' ? effortLongue : 7;
    acts.push(sortie(s.date, { effort }));
  }
  for (const j of ['2026-10-28', '2026-11-04', '2026-11-11']) acts.push(sortie(j)); // mercredis hors plan
  return acts;
}

test('écart entre effort ressenti et effort visé', () => {
  assert.deepEqual(ecartRessenti('facile', 6), { vise: [3, 4], effort: 6, ecart: 'plus-dur' });
  assert.equal(ecartRessenti('facile', 5).ecart, 'conforme');
  assert.equal(ecartRessenti('tempo', 4).ecart, 'plus-facile');
  assert.equal(ecartRessenti('facile', null), null, 'sans note, aucun écart inventé');
  assert.equal(ecartRessenti('renforcement', 5), null, 'pas de cible d’effort pour la force');
});

test('assiduité, ressenti par type et jours réellement utilisés', () => {
  const acts = historique();
  const a = assiduiteSemaines(plan, acts, AUJ);
  assert.equal(a.semaines.length, 6);
  assert.ok(a.prevues > 0 && a.faites < a.prevues, 'les mardis manqués comptent');
  assert.ok(a.semaines.every((w) => w.faites <= w.prevues));
  const facile = ressentiParType(plan, acts, AUJ).find((g) => g.type === 'facile');
  assert.ok(facile, 'des courses faciles notées');
  assert.equal(facile.constat, 'plus-dur');
  assert.match(facile.message, /plus dures que prévu/);
  const calme = ressentiParType(plan, historique({ effortFacile: 3 }), AUJ).find((g) => g.type === 'facile');
  assert.equal(calme.constat, 'conforme');
  const j = joursReels(plan, acts, AUJ);
  assert.equal(j.parJour[1].manquees, j.parJour[1].prevues, 'tous les mardis manqués');
  assert.equal(j.parJour[2].sortiesLibres, 3);
  assert.deepEqual({ de: j.suggestion.de, vers: j.suggestion.vers }, { de: 1, vers: 2 });
  assert.match(j.suggestion.raison, /mardi.*mercredi/);
  // Strava et doublons ne comptent pas.
  const strava = historique().map((x) => ({ ...x, source: 'strava' }));
  assert.equal(assiduiteSemaines(plan, strava, AUJ).faites, 0);
  assert.equal(joursReels(plan, strava, AUJ).suggestion, null);
});

test('signaux pour le recalcul : séances nettement plus dures que visé', () => {
  // Deux semaines : course facile et sorties longues ressenties à 7/10 (visé 3 à 5).
  const s = signauxRessenti(plan, historique({ effortLongue: 7 }), AUJ);
  assert.equal(s.notees, 4);
  assert.equal(s.plusDur, 3);
  assert.equal(s.tropDur, true);
  assert.equal(signauxRessenti(plan, historique(), AUJ).tropDur, false, 'une seule séance plus dure : pas de signal');
  assert.equal(signauxRessenti(plan, historique({ effortFacile: 4 }), AUJ).tropDur, false);
  assert.equal(signauxRessenti(plan, [], AUJ).notees, 0);
});

test('recalcul hebdomadaire : séances plus dures que visé → maintien, jamais de hausse', () => {
  const dur = recalculerFutur(plan, { aujourdhui: AUJ, activites: historique({ effortLongue: 7, mardis: true }) });
  assert.equal(dur.bilan.assiduite, 1, 'toutes les séances faites');
  assert.equal(dur.decision, 'maintien');
  assert.match(dur.motif, /nettement plus dure\(s\) que visé/);
  assert.ok(dur.changements.length > 0 && dur.changements.every((c) => !/Footing facile \(recalcul\)/.test(c.apres)), 'volume légèrement réduit, intensité gardée');
  const bien = recalculerFutur(plan, { aujourdhui: AUJ, activites: historique({ effortFacile: 4, mardis: true }) });
  assert.equal(bien.decision, 'progression');
  assert.equal(bien.changements.length, 0);
});

test('changer un jour d’entraînement : mêmes séances, nouveau jour, rien d’ajouté', () => {
  const avant = toutesSeances(plan);
  const r = changerJours(plan, 1, 2, AUJ);
  const apres = toutesSeances(r.plan);
  assert.equal(apres.length, avant.length, 'aucune séance ajoutée ni retirée');
  assert.deepEqual(r.plan.questionnaire.jours, [2, 3, 6]);
  assert.ok(r.changements.length > 10);
  assert.ok(apres.filter((s) => s.date > AUJ).every((s) => jourSemaine(s.date) !== 1), 'plus de séance future le mardi');
  assert.ok(apres.filter((s) => s.date < AUJ && jourSemaine(s.date) === 1).length > 0, 'le passé ne bouge pas');
  for (const c of r.changements) {
    const s = apres.find((x) => x.id === c.seanceId);
    assert.equal(s.date, c.date);
    assert.equal(jourSemaine(s.date), 2);
  }
  assert.throws(() => changerJours(plan, 2, 4, AUJ), /ne fait pas partie/);
  assert.throws(() => changerJours(plan, 1, 3, AUJ), /fait déjà partie/);
  // Une course : sa semaine reste telle quelle.
  const avecCourse = structuredClone(plan);
  const sem = avecCourse.semaines.find((w) => w.debut === '2026-12-07');
  sem.seances.push({ id: 'course-1', type: 'competition', date: '2026-12-13', libelle: '10 km (essai)' });
  const rc = changerJours(avecCourse, 1, 2, AUJ);
  assert.ok(toutesSeances(rc.plan).some((s) => s.date === '2026-12-08'), 'mardi de la semaine de course gardé');
  assert.match(rc.alertes.join(' '), /date d’origine/);
});

test('performance récente mesurée : repères d’allure mis à jour, Strava exclue', () => {
  const recente = sortie('2026-11-14', { efforts: { 5000: 25 * 60000, 1000: 4.6 * 60000 } });
  const p = performanceRecente(plan, [recente], AUJ);
  assert.equal(p.distanceM, 5000);
  assert.equal(p.tempsS, 1500);
  assert.ok(p.indice > plan.forme.indice + 1);
  assert.equal(p.inhabituel, false, '5 km en 25 min : progression plausible');
  assert.equal(performanceRecente(plan, [sortie('2026-11-14', { efforts: { 5000: 15 * 60000 } })], AUJ).inhabituel, true, '5 km en 15 min depuis 10 km en 60 min : à vérifier');
  assert.equal(performanceRecente(plan, [{ ...recente, source: 'strava' }], AUJ), null, 'Strava exclue du calcul du plan');
  assert.equal(performanceRecente(plan, [{ ...recente, jour: '2026-08-01' }], AUJ), null, 'trop ancienne');
  assert.equal(performanceRecente(plan, [sortie('2026-11-14', { efforts: { 5000: 31 * 60000 } })], AUJ), null, 'pas mieux que les repères');
  const r = appliquerPerformance(plan, p, AUJ);
  assert.equal(r.plan.forme.indice, Math.round(p.indice * 10) / 10);
  assert.equal(r.plan.reperes.observee.source, 'gps');
  assert.equal(r.plan.reperes.observee.activiteId, recente.id);
  assert.equal(r.plan.questionnaire.performance.distanceM, 5000);
  assert.ok(r.plan.evaluation, 'objectif réévalué');
  assert.match(r.motif, /non validée par un coach/);
  assert.equal(performanceRecente(r.plan, [recente], AUJ), null, 'déjà prise en compte');
  const s = suiviPlan(plan, [...historique(), recente], AUJ);
  assert.ok(s.performance && s.jours.suggestion && s.ressenti.length && s.effortsNotes > 0);
});

test('aucune donnée : rien d’inventé', () => {
  const s = suiviPlan(plan, [], ajouterJours(AUJ, 0));
  assert.equal(s.assiduite.faites, 0);
  assert.deepEqual(s.ressenti, []);
  assert.equal(s.jours.suggestion, null);
  assert.equal(s.performance, null);
});
