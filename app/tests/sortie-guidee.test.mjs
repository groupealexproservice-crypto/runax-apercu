// Lot 8 : plan de course (temps de passage, stratégies, écart en course), pause automatique,
// suivi d'un parcours enregistré. Positions fictives calculées : aucun téléphone n'est simulé ici.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planAllure, ecartPlan, phraseEcart, texteEcart, referencesCourse, plusRapideQueEstimation, comparerKilometres, tempsAuPassage, M_PAR_MILLE, STRATEGIES,
} from '../shared/strategie.mjs';
import { detecterArret, detecterReprise, glisser } from '../shared/auto-pause.mjs';
import { preparerParcours, projeter, creerSuivi, avancerSuivi, etatSuivi } from '../shared/suivi-parcours.mjs';
import * as T from '../shared/track.mjs';
import { genererPlan, toutesSeances } from '../shared/plan.mjs';
import { tempsPredit } from '../shared/forme.mjs';

const M_PAR_DEG_LAT = 111194.9;

test('temps de passage : chaque stratégie garde le temps final', () => {
  for (const s of STRATEGIES) {
    const p = planAllure({ distanceM: 10000, tempsS: 3000, strategie: s.id });
    assert.equal(p.passages.length, 10);
    assert.equal(p.passages.at(-1).tempsS, 3000, `${s.id} : arrivée au temps visé`);
    assert.ok(p.passages.every((x, i) => i === 0 || x.tempsS > p.passages[i - 1].tempsS));
  }
  const reg = planAllure({ distanceM: 10000, tempsS: 3000 });
  assert.ok(reg.passages.every((x) => x.allureSecKm === 300));
  const neg = planAllure({ distanceM: 10000, tempsS: 3000, strategie: 'negative' });
  assert.ok(neg.moitie.tempsS > 1500, 'première moitié plus lente');
  assert.ok(neg.passages[0].allureSecKm > neg.passages[9].allureSecKm);
  const pru = planAllure({ distanceM: 42195, tempsS: 4 * 3600, strategie: 'prudente' });
  assert.ok(pru.passages[0].allureSecKm > pru.passages[20].allureSecKm, 'départ retenu');
  assert.equal(pru.passages.at(-1).partiel, true, 'les 195 derniers mètres');
  assert.equal(pru.passages.length, 43);
  const mi = planAllure({ distanceM: 21097.5, tempsS: 6300, pasM: M_PAR_MILLE });
  assert.equal(mi.passages.length, 14, 'au mille pour un semi');
  assert.throws(() => planAllure({ distanceM: 10000, tempsS: 600 }), /Allure hors de portée/);
  assert.throws(() => planAllure({ distanceM: 500, tempsS: 600 }), /Distance/);
});

test('écart en course : avance, retard, dans les temps, arrivée prévue', () => {
  const p = planAllure({ distanceM: 10000, tempsS: 3000 });
  const a = ecartPlan(p, 3000, 880);
  assert.equal(a.statut, 'avance');
  assert.equal(a.ecartS, -20);
  assert.equal(a.arriveePrevueS, 2980);
  assert.equal(phraseEcart(a), '20 secondes d’avance sur ton plan.');
  assert.equal(texteEcart(a), '20 s d’avance');
  const r = ecartPlan(p, 5000, 1572);
  assert.equal(r.statut, 'retard');
  assert.equal(phraseEcart(r), '1 minute 12 de retard sur ton plan.');
  assert.equal(texteEcart(r), '1:12 de retard');
  assert.equal(ecartPlan(p, 2000, 603).statut, 'dans-les-temps');
  assert.equal(ecartPlan(p, 20, 10), null, 'rien avant 50 m');
  assert.equal(ecartPlan(p, 10050, 3010).termine, true);
});

test('références : coach, objectif, estimation, chacune avec sa mention', () => {
  const q = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-10-05', dateObjectif: '2027-03-14', objectifTemps: 3300, performance: { distanceM: 10000, tempsS: 3600 } };
  const plan = genererPlan(q, 'p');
  const course = toutesSeances(plan).find((s) => s.type === 'competition' && s.objectifPrincipal);
  assert.ok(course);
  let refs = referencesCourse(plan, { seance: course });
  assert.deepEqual(refs.map((x) => x.id), ['objectif', 'estimation']);
  assert.equal(refs[0].tempsS, 3300);
  assert.match(refs[0].mention, /non validé par un coach/);
  assert.equal(refs[1].tempsS, tempsPredit(plan.forme.indice, 10000));
  assert.match(refs[1].mention, /non validée par un coach/);
  assert.deepEqual(plusRapideQueEstimation(refs, 3300), { estimationS: refs[1].tempsS, ecartPct: 8 });
  assert.equal(plusRapideQueEstimation(refs, 3550), null);
  // Allure de course validée par le coach : elle seule est « validée ».
  const valide = { ...plan, validation: { statut: 'validee', par: 'Alex' }, cibles: { competition: { minSecKm: 325, maxSecKm: 335 } } };
  refs = referencesCourse(valide, { seance: course });
  assert.equal(refs[0].id, 'validee');
  assert.equal(refs[0].tempsS, 3300);
  assert.match(refs[0].mention, /validée par Alex \(coach RUNAX\)/);
  // Autre distance (calculateur) : pas d'objectif ni de validation, seulement l'estimation.
  assert.deepEqual(referencesCourse(valide, { distanceM: 21097.5 }).map((x) => x.id), ['estimation']);
  assert.deepEqual(referencesCourse(null, { distanceM: 10000 }), [], 'sans plan : rien d’inventé');
});

test('résumé : écart par kilomètre et temps au passage de la distance', () => {
  const p = { distanceM: 3000, tempsS: 900, strategie: 'reguliere' };
  const kms = [{ n: 1, distanceM: 1000, dureeMs: 295000 }, { n: 2, distanceM: 1000, dureeMs: 305000 }, { n: 3, distanceM: 1000, dureeMs: 310000 }, { n: 4, distanceM: 120, dureeMs: 40000, partiel: true }];
  const c = comparerKilometres(p, kms);
  assert.deepEqual(c.map((k) => k.ecartS), [-5, 5, 10, null]);
  assert.equal(tempsAuPassage(kms, 3000), 910);
  assert.equal(tempsAuPassage(kms, 3060), 930);
  assert.equal(tempsAuPassage(kms.slice(0, 2), 3000), null);
});

/** Positions toutes les secondes : `vitesse` m/s vers le nord, bruit fixe facultatif. */
function positions(debut, secondes, { vitesse = 3, lat0 = 45.5, acc = 6, bruit = 0 } = {}) {
  const out = [];
  let lat = lat0;
  for (let s = 0; s < secondes; s++) {
    lat += vitesse / M_PAR_DEG_LAT;
    const b = bruit ? ((s * 7) % 5 - 2) * bruit / M_PAR_DEG_LAT : 0;
    out.push({ t: debut + s * 1000, lat: lat + b, lon: -73.6, acc });
  }
  return out;
}

test('pause automatique : arrêt détecté, reprise détectée, bruit GPS sur place ignoré', () => {
  const t0 = Date.UTC(2026, 11, 1, 12);
  const course = positions(t0, 30);
  const arret = positions(t0 + 30000, 15, { vitesse: 0, lat0: course.at(-1).lat, bruit: 1.5 });
  let f = [];
  for (const p of course) f = glisser(f, p);
  assert.equal(detecterArret(f, course.at(-1).t), null, 'en mouvement : pas d’arrêt');
  let debut = null;
  for (const p of arret) { f = glisser(f, p); debut ??= detecterArret(f, p.t); }
  assert.ok(debut >= t0 + 27000 && debut <= t0 + 31000, 'arrêt daté de son début, à 3 s près');
  assert.equal(detecterReprise(f, arret.at(-1).t), null, 'sur place : pas de reprise');
  const repart = positions(t0 + 45000, 6, { lat0: arret.at(-1).lat });
  let reprise = null;
  for (const p of repart) { f = glisser(f, p); reprise ??= detecterReprise(f, p.t); }
  assert.ok(reprise >= t0 + 42000 && reprise <= t0 + 46000, 'reprise datée du début du mouvement, à 3 s près');
  // Marche lente (1,3 m/s) : pas de pause en marchant.
  let m = [];
  let pause = null;
  for (const p of positions(t0, 40, { vitesse: 1.3 })) { m = glisser(m, p); pause ??= detecterArret(m, p.t, { sport: 'marche' }); }
  assert.equal(pause, null);
  // Signal trop imprécis : aucune décision.
  let imp = [];
  for (const p of positions(t0, 20, { vitesse: 0, acc: 40 })) imp = glisser(imp, p);
  assert.equal(detecterArret(imp, t0 + 19000), null);
});

test('trace : pause automatique datée, points de l’arrêt retirés, comptée dans le résumé', () => {
  const t0 = Date.UTC(2026, 11, 1, 12);
  const tr = T.creerTrace('course', t0);
  const pts = positions(t0, 60);
  for (const p of pts) T.ajouterPosition(tr, p);
  const avant = T.mesures(tr, t0 + 60000).distanceM;
  assert.ok(T.pauseAuto(tr, t0 + 50000, t0 + 60000));
  const apres = T.mesures(tr, t0 + 60000);
  assert.ok(apres.distanceM < avant, 'les points après le début de l’arrêt sont retirés');
  assert.equal(apres.dureeMs, 50000, 'le temps d’arrêt n’est pas compté');
  assert.ok(T.reprendre(tr, t0 + 90000));
  for (const p of positions(t0 + 91000, 30, { lat0: pts.at(-1).lat })) T.ajouterPosition(tr, p);
  T.terminer(tr, t0 + 121000);
  const r = T.resumer(tr);
  assert.equal(r.pausesAuto, 1);
  assert.equal(r.pausesMs, 40000);
  const v = T.validerTrace(JSON.parse(JSON.stringify(tr)));
  assert.equal(v.pauses[0].raison, 'auto', 'la nature de la pause survit à l’envoi au serveur');
});

/** Parcours fictif en L : 1 km vers le nord puis 1 km vers l'est. */
function parcoursL() {
  const lat0 = 45.5, lon0 = -73.6;
  const dLon = 1000 / (M_PAR_DEG_LAT * Math.cos((45.509 * Math.PI) / 180));
  return { id: 'p1', nom: 'Boucle d’essai', segments: [[{ lat: lat0, lon: lon0 }, { lat: lat0 + 1000 / M_PAR_DEG_LAT, lon: lon0 }, { lat: lat0 + 1000 / M_PAR_DEG_LAT, lon: lon0 + dLon }]] };
}

test('parcours : progression, écart, alerte après écart soutenu, retour, arrivée', () => {
  const pc = preparerParcours(parcoursL());
  assert.ok(Math.abs(pc.longueurM - 2000) < 5);
  const s = creerSuivi();
  const t0 = Date.UTC(2026, 11, 1, 12);
  const lat = (m) => 45.5 + m / M_PAR_DEG_LAT;
  assert.deepEqual(avancerSuivi(s, pc, { t: t0, lat: lat(0), lon: -73.6, acc: 5 }), ['rejoint']);
  avancerSuivi(s, pc, { t: t0 + 100000, lat: lat(400), lon: -73.6, acc: 5 });
  assert.ok(Math.abs(etatSuivi(s, pc).progresM - 400) < 3);
  assert.ok(Math.abs(etatSuivi(s, pc).resteM - 1600) < 5);
  // 80 m à l'ouest du tracé : alerte seulement après 15 s.
  const ouest = -73.6 - 80 / (M_PAR_DEG_LAT * Math.cos((45.5 * Math.PI) / 180));
  assert.deepEqual(avancerSuivi(s, pc, { t: t0 + 101000, lat: lat(410), lon: ouest, acc: 5 }), []);
  assert.deepEqual(avancerSuivi(s, pc, { t: t0 + 110000, lat: lat(420), lon: ouest, acc: 5 }), []);
  assert.deepEqual(avancerSuivi(s, pc, { t: t0 + 117000, lat: lat(430), lon: ouest, acc: 5 }), ['hors']);
  assert.ok(etatSuivi(s, pc).hors && etatSuivi(s, pc).ecartM > 70);
  assert.ok(Math.abs(etatSuivi(s, pc).progresM - 400) < 3, 'la progression ne bouge pas hors du tracé');
  assert.deepEqual(avancerSuivi(s, pc, { t: t0 + 130000, lat: lat(500), lon: -73.6, acc: 5 }), ['retour']);
  const fin = pc.points.at(-1);
  avancerSuivi(s, pc, { t: t0 + 300000, lat: lat(1000), lon: -73.6, acc: 5 });
  assert.deepEqual(avancerSuivi(s, pc, { t: t0 + 600000, lat: fin.lat, lon: fin.lon, acc: 5 }), ['arrivee']);
  assert.equal(etatSuivi(s, pc).resteM, 0);
});

test('parcours aller-retour : la progression suit le sens de la course', () => {
  const lat0 = 45.5, lon0 = -73.6, k = 1 / M_PAR_DEG_LAT;
  const pc = preparerParcours({ nom: 'Aller-retour', segments: [[{ lat: lat0, lon: lon0 }, { lat: lat0 + 1000 * k, lon: lon0 }, { lat: lat0, lon: lon0 }]] });
  assert.equal(projeter(pc, { lat: lat0 + 200 * k, lon: lon0 }, 150).progresM, 200, 'à l’aller');
  assert.equal(projeter(pc, { lat: lat0 + 200 * k, lon: lon0 }, 1750).progresM, 1800, 'au retour');
  assert.throws(() => preparerParcours({ segments: [[{ lat: 45, lon: -73 }]] }), /sans tracé/);
  // Allègement : 10 000 points ramenés à 2 500 au plus, longueur gardée.
  const dense = [];
  for (let i = 0; i < 10000; i++) dense.push({ lat: lat0 + i * k, lon: lon0 });
  const leger = preparerParcours({ segments: [dense] }, { maxPoints: 2500 });
  assert.ok(leger.points.length <= 2501);
  assert.ok(Math.abs(leger.longueurM - 9999) < 2);
});
