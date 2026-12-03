// Lot 9 : fractions mesurées des séances guidées, allures réelles comparées aux repères.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../shared/track.mjs';
import { creerGuidage, avancerGuidage, passerEtape, construireEtapes } from '../shared/seances.mjs';
import { genererPlan, toutesSeances, allureReference } from '../shared/plan.mjs';
import { ajouterJours } from '../shared/dates.mjs';
import {
  situerAllure, natureVisee, analyserFractions, syntheseFractions, alluresParType, messageAllures, phraseFractions, DISTANCE_FIABLE_M,
} from '../shared/fractions.mjs';
import { suiviPlan } from '../shared/sur-mesure.mjs';

const M_PAR_DEG_LAT = 111194.9;
const T0 = Date.UTC(2026, 10, 10, 22, 0, 0);
const fAllure = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/**
 * Simule l'enregistreur : une position par seconde, vitesse selon l'étape en cours,
 * bornes d'étapes notées comme dans web/js/enregistreur.mjs (interpolées entre deux secondes).
 */
function simuler(etapes, vitesses, { dureeMaxS = 3600, manuel = {} } = {}) {
  const tr = T.creerTrace('course', T0);
  const g = creerGuidage(etapes);
  T.marquerEtape(tr, T0, 0, etapes[0], { dureeMs: 0, distanceM: 0 });
  let lat = 45.5, dernier = null;
  T.ajouterPosition(tr, { t: T0, lat, lon: -73.57, acc: 5 });
  const noter = (ev, m, estManuel) => {
    const fin = tr.etapes[tr.etapes.length - 1];
    let borne = null;
    if (!estManuel && fin && !fin.fin) {
      const cible = fin.mesure === 'duree' ? { dureeMs: fin.dureeMs + fin.valeur * 1000 } : { distanceM: fin.distanceM + fin.valeur };
      borne = T.interpolerBorne(dernier, m, cible);
    }
    if (ev.type === 'etape') T.marquerEtape(tr, m.t, ev.index, ev.etape, borne);
    else T.marquerEtape(tr, m.t, etapes.length, null, borne);
  };
  for (let s = 1; s <= dureeMaxS && !g.termine; s++) {
    const t = T0 + s * 1000;
    lat += (vitesses[g.etapes[g.index].nature] ?? 3) / M_PAR_DEG_LAT;
    T.ajouterPosition(tr, { t, lat, lon: -73.57, acc: 5 });
    const m = { ...T.mesures(tr, t), t };
    if (manuel[s]) for (const ev of passerEtape(g, m.dureeMs, m.distanceM)) noter(ev, m, true);
    for (const ev of avancerGuidage(g, m.dureeMs, m.distanceM)) noter(ev, m, false);
    dernier = m;
  }
  const fin = T0 + (Math.ceil((tr.segments[0].at(-1).t - T0) / 1000) + 5) * 1000;
  T.terminer(tr, fin);
  return tr;
}

const SEANCE_400 = [
  { nature: 'echauffement', libelle: 'Échauffement', mesure: 'duree', valeur: 60 },
  ...[1, 2, 3].flatMap((n) => [
    { nature: 'effort', libelle: 'Effort', mesure: 'distance', valeur: 400, repetition: { n, total: 3 } },
    ...(n < 3 ? [{ nature: 'recuperation', libelle: 'Récupération', mesure: 'duree', valeur: 60, repetition: { n, total: 3 } }] : []),
  ]),
  { nature: 'retour', libelle: 'Retour au calme', mesure: 'duree', valeur: 30 },
];

test('interpolerBorne : instant exact entre deux mesures, en temps comme en distance', () => {
  const prec = { dureeMs: 10000, distanceM: 30 }, cur = { dureeMs: 11000, distanceM: 34 };
  assert.deepEqual(T.interpolerBorne(prec, cur, { dureeMs: 10250 }), { dureeMs: 10250, distanceM: 31 });
  assert.deepEqual(T.interpolerBorne(prec, cur, { distanceM: 33 }), { dureeMs: 10750, distanceM: 33 });
  // Bornée aux deux mesures ; sans mesure précédente : la mesure présente.
  assert.deepEqual(T.interpolerBorne(prec, cur, { dureeMs: 20000 }), { dureeMs: 11000, distanceM: 34 });
  assert.deepEqual(T.interpolerBorne(null, cur, { dureeMs: 10500 }), cur);
});

test('fractions : 3 × 400 m à 4 m/s mesurés à la seconde près (250 s/km)', () => {
  const tr = simuler(SEANCE_400, { echauffement: 3, effort: 4, recuperation: 2, retour: 2.5 });
  const r = T.resumer(tr);
  assert.equal(r.fractions.length, SEANCE_400.length);
  const efforts = r.fractions.filter((f) => f.nature === 'effort');
  assert.equal(efforts.length, 3);
  for (const f of efforts) {
    assert.ok(Math.abs(f.distanceM - 400) <= 5, `distance ${f.distanceM}`);
    assert.ok(Math.abs(f.dureeMs - 100000) <= 1500, `durée ${f.dureeMs}`);
    assert.ok(Math.abs(f.allureSecKm - 250) <= 5, `allure ${f.allureSecKm}`);
    assert.equal(f.complete, true);
  }
  assert.deepEqual(efforts.map((f) => f.rep.n), [1, 2, 3]);
  const recups = r.fractions.filter((f) => f.nature === 'recuperation');
  for (const f of recups) assert.ok(Math.abs(f.dureeMs - 60000) <= 1000 && Math.abs(f.distanceM - 120) <= 5);
  // La trace passe la validation du serveur et le résumé recalculé garde les fractions.
  const v = T.validerTrace(JSON.parse(JSON.stringify(tr)));
  assert.deepEqual(T.resumer(v).fractions, r.fractions);
});

test('fractions : étape passée à la main et sortie arrêtée en cours d’étape', () => {
  // Effort 2 passé à la main à mi-chemin (seconde 60 + 100 + 60 + 50).
  const tr = simuler(SEANCE_400, { echauffement: 3, effort: 4, recuperation: 2, retour: 2.5 }, { manuel: { 270: true } });
  const efforts = T.resumer(tr).fractions.filter((f) => f.nature === 'effort');
  assert.equal(efforts[1].complete, false);
  assert.ok(efforts[1].distanceM < 400);
  // Arrêt pendant le 3e effort : fraction notée « arrêtée ».
  const tr2 = simuler(SEANCE_400, { echauffement: 3, effort: 4, recuperation: 2 }, { dureeMaxS: 60 + 100 + 60 + 100 + 60 + 40 });
  const f2 = T.resumer(tr2).fractions;
  const der = f2[f2.length - 1];
  assert.equal(der.nature, 'effort');
  assert.equal(der.arretee, true);
  assert.equal(der.complete, false);
});

test('validerTrace : étapes vérifiées, désordre ramené sans refuser la sortie', () => {
  const tr = simuler(SEANCE_400.slice(0, 3), { echauffement: 3, effort: 4, recuperation: 2 });
  const o = JSON.parse(JSON.stringify(tr));
  // Marque invalide ou hors de la sortie : ignorée, la sortie elle-même est gardée.
  const mauvaises = [{ ...o.etapes[0], nature: 'inconnue' }, { ...o.etapes[1], t: o.fin + 60000 }, { ...o.etapes[2], valeur: undefined }, null, 'x', ...o.etapes.slice(3)];
  const vm = T.validerTrace({ ...o, etapes: mauvaises });
  assert.equal(vm.etapes.length, o.etapes.length - 3);
  assert.ok(vm.segments.length && vm.etapes.every((m) => m.fin || m.nature));
  const desordre = structuredClone(o.etapes);
  desordre[1].dureeMs = 1000; // plus tôt que l'étape précédente : ramené à elle
  const v = T.validerTrace({ ...o, etapes: desordre });
  assert.ok(v.etapes[1].dureeMs >= v.etapes[0].dureeMs);
  // Les traces sans étapes (anciennes, importées) restent valides.
  const sans = { ...o };
  delete sans.etapes;
  assert.deepEqual(T.resumer(T.validerTrace(sans)).fractions, []);
  // Libellé tronqué, répétition gardée.
  const long = structuredClone(o.etapes);
  long[1].libelle = 'x'.repeat(200);
  assert.equal(T.validerTrace({ ...o, etapes: long }).etapes[1].libelle.length, 60);
});

test('pause automatique : jamais datée avant le dernier début d’étape', () => {
  const tr = T.creerTrace('course', T0);
  for (let s = 0; s <= 30; s++) T.ajouterPosition(tr, { t: T0 + s * 1000, lat: 45.5 + (s * 3) / M_PAR_DEG_LAT, lon: -73.57, acc: 5 });
  T.marquerEtape(tr, T0 + 25000, 1, { nature: 'effort', libelle: 'Effort', mesure: 'duree', valeur: 60 });
  T.pauseAuto(tr, T0 + 20000, T0 + 31000);
  assert.equal(tr.pauses[0].debut, T0 + 25000);
});

test('situer une allure dans un repère (marge de 3 s/km)', () => {
  const ref = { minSecKm: 300, maxSecKm: 320 };
  assert.deepEqual(situerAllure(298, ref), { position: 'dans', ecartSecKm: 0 });
  assert.deepEqual(situerAllure(290, ref), { position: 'rapide', ecartSecKm: 10 });
  assert.deepEqual(situerAllure(335, ref), { position: 'lent', ecartSecKm: 15 });
  assert.equal(situerAllure(300, null), null);
  assert.equal(natureVisee('facile'), 'course');
  assert.equal(natureVisee('intervalles'), 'effort');
  assert.equal(natureVisee('cotes'), null);
  assert.equal(natureVisee('trail'), null);
});

// Mardi, jeudi, dimanche ; performance déclarée : 10 km en 60 min.
const q = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-10-05', duree: 'annee', objectifTemps: 3300, performance: { distanceM: 10000, tempsS: 3600 } };
const AUJ = '2026-11-18';
const plan = genererPlan(q, 'p');

test('analyse des fractions d’une séance du plan : repère, moyenne, régularité, dérive', () => {
  const seance = toutesSeances(plan).find((s) => s.type === 'intervalles' && s.zone);
  assert.ok(seance, 'séance d’intervalles dans le plan');
  const ref = allureReference(plan, seance);
  assert.equal(ref.statut, 'indicative');
  const effort = (n, allure, distanceM = 800) => ({ i: n, nature: 'effort', libelle: 'Effort', rep: { n, total: 4 }, mesure: 'distance', valeur: 800, distanceM, dureeMs: Math.round(allure * distanceM), allureSecKm: allure, complete: true, arretee: false });
  const resume = {
    sport: 'course',
    fractions: [
      { i: 0, nature: 'echauffement', libelle: 'Échauffement', mesure: 'duree', valeur: 900, distanceM: 2500, dureeMs: 900000, allureSecKm: 360, complete: true },
      effort(1, ref.minSecKm), effort(2, ref.maxSecKm), effort(3, ref.maxSecKm + 6), effort(4, ref.maxSecKm + 12),
    ],
  };
  const a = analyserFractions(resume, { plan, seance });
  assert.equal(a.nature, 'effort');
  assert.equal(a.nb, 4);
  assert.equal(a.completes, 4);
  assert.equal(a.ref.minSecKm, ref.minSecKm);
  assert.deepEqual(a.fractions.filter((f) => f.nature === 'effort').map((f) => f.situation.position), ['dans', 'dans', 'lent', 'lent']);
  assert.equal(a.fractions[0].situation, null); // l'échauffement n'est pas comparé
  assert.equal(a.regularite.ecartSecKm, ref.maxSecKm + 12 - ref.minSecKm);
  assert.ok(a.regularite.deriveSecKm > 0, 'les dernières fractions sont plus lentes');
  assert.match(phraseFractions(a, fAllure), /^4 fractions : allure moyenne \d+:\d\d/);
  // Fractions trop courtes : affichées, jamais comparées.
  const courtes = analyserFractions({ fractions: [effort(1, ref.minSecKm - 30, 150), effort(2, ref.minSecKm - 30, 150)] }, { plan, seance });
  assert.equal(courtes.courtes, 2);
  assert.ok(courtes.fractions.every((f) => f.situation === null && !f.fiable));
  assert.ok(DISTANCE_FIABLE_M === 200);
  // Sans plan ni séance : allures sans comparaison.
  const libre = analyserFractions(resume);
  assert.equal(libre.ref, null);
  assert.equal(libre.moyenne.situation, null);
  assert.equal(analyserFractions({ fractions: [] }), null);
});

test('allures réelles par type : sorties faciles trop rapides, fractions de tempo mesurées', () => {
  // Copie du plan : deux séances faciles passées deviennent des tempos (les premières semaines n'en ont pas).
  const plan2 = structuredClone(plan);
  const passees = toutesSeances(plan2).filter((s) => s.date < AUJ && s.date >= ajouterJours(AUJ, -42) && s.type === 'facile');
  const inter = passees.slice(0, 2);
  for (const s of inter) Object.assign(s, { type: 'tempo', zone: 'seuil' });
  const faciles = passees.slice(-3);
  assert.equal(faciles.length, 3);
  const ref = allureReference(plan2, faciles[0]);
  let n = 0;
  const acts = faciles.map((s) => {
    const allure = ref.minSecKm - 30; // 30 s/km plus rapide que la plage
    return { id: `f${++n}`, sport: 'course', jour: s.date, seanceId: s.id, source: 'gps', complet: true, distanceM: 8000, dureeMs: allure * 8000 };
  });
  // Une séance de qualité sans guidage : pas comptée (l'allure globale mêle échauffement et récupérations).
  acts.push({ id: 'q1', sport: 'course', jour: inter[0].date, seanceId: inter[0].id, source: 'gps', complet: true, distanceM: 9000, dureeMs: 9000 * 330 });
  // La même avec des fractions mesurées : comptée.
  const refQ = allureReference(plan2, inter[1]);
  const synth = syntheseFractions([{ nature: 'effort', distanceM: 2400, dureeMs: 2400 * refQ.maxSecKm, complete: true }]);
  acts.push({ id: 'q2', sport: 'course', jour: inter[1].date, seanceId: inter[1].id, source: 'gps', complet: true, distanceM: 9000, dureeMs: 9000 * 330, fractions: synth });
  // Strava n'entre jamais dans le calcul du plan.
  acts.push({ id: 's1', sport: 'course', jour: faciles[0].date, source: 'strava', complet: true, distanceM: 8000, dureeMs: 8000 * 200 });

  const g = alluresParType(plan2, acts, AUJ);
  const facile = g.find((x) => x.type === 'facile');
  assert.equal(facile.n, 3);
  assert.equal(facile.rapide, 3);
  assert.equal(facile.constat, 'plus-rapide');
  assert.equal(facile.ecartMoyenSecKm, -30);
  const msg = messageAllures(facile, { fAllure });
  assert.match(msg, /3 séances sur 3 plus rapides que ton repère/);
  assert.match(msg, /30 s\/km/);
  // Plage affichée avec une seule unité quand l'écran fournit son format.
  const msg2 = messageAllures(facile, { fAllure, fPlage: (a, b) => `${fAllure(a)} à ${fAllure(b)} /km`, fEcart: (x) => `${Math.abs(x)} s/mi` });
  assert.ok(!/\/km à/.test(msg2), msg2);
  assert.match(msg2, /30 s\/mi/);
  const qualite = g.find((x) => x.type === 'tempo');
  assert.equal(qualite.n, 1);
  assert.equal(qualite.seances[0].activiteId, 'q2');
  assert.equal(qualite.constat, 'peu');
  assert.equal(messageAllures(qualite, { fAllure }), null);
  // Intégré à « Mon suivi », sans les sorties Strava.
  const s = suiviPlan(plan2, acts, AUJ);
  assert.equal(s.allures.find((x) => x.type === 'facile').n, 3);
});

test('construireEtapes : chaque étape porte nature, mesure et valeur notées dans la trace', () => {
  const etapes = construireEtapes('intervalles', { repetitions: 4, effortM: 400, recupS: 90 });
  const tr = T.creerTrace('course', T0);
  for (const [i, e] of etapes.entries()) T.marquerEtape(tr, T0 + i * 1000, i, e, { dureeMs: i * 1000, distanceM: i * 3 });
  assert.equal(tr.etapes.length, etapes.length);
  assert.ok(tr.etapes.every((m) => T.NATURES_ETAPE.includes(m.nature) && ['duree', 'distance'].includes(m.mesure)));
  assert.doesNotThrow(() => T.validerTrace({ ...JSON.parse(JSON.stringify(tr)), fin: T0 + 60000 }));
});

test('signal GPS perdu pendant une fraction : allure non calculée, exclue de la moyenne et du cumul', () => {
  const tr = simuler(SEANCE_400, { echauffement: 3, effort: 4, recuperation: 2, retour: 2.5 });
  const m2 = tr.etapes.find((m) => m.nature === 'effort' && m.rep?.n === 2);
  tr.lacunes.push({ debut: m2.t + 10000, fin: m2.t + 30000, raison: 'signal', ecartM: 80 });
  const r = T.resumer(tr);
  const efforts = r.fractions.filter((f) => f.nature === 'effort');
  assert.deepEqual(efforts.map((f) => !!f.signalPerdu), [false, true, false]);
  assert.equal(efforts[1].allureSecKm, null);
  // Une perte de signal hors des fractions d'effort ne les touche pas.
  assert.ok(r.fractions.filter((f) => f.signalPerdu).length === 1);
  const a = analyserFractions(r, {});
  assert.equal(a.perdues, 1);
  assert.equal(a.courtes, 0);
  assert.ok(Math.abs(a.moyenne.allureSecKm - 250) <= 5, `moyenne sur les fractions mesurées : ${a.moyenne.allureSecKm}`);
  assert.match(phraseFractions(a, fAllure), /1 fraction sans signal GPS exclue/);
  assert.equal(syntheseFractions(r.fractions).effort.nb, 2);
});
