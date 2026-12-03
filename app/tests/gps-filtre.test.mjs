// Filtre GPS, arrêt, pause automatique, temps d'interruption, allure instantanée, fréquence cardiaque.
// Toutes les traces sont SIMULÉES (tests/simulation-gps.mjs) : ces tests ne remplacent pas un essai terrain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../shared/track.mjs';
import { creerFiltre, filtrer } from '../shared/filtre-gps.mjs';
import { simuler, rejouer, SCENARIOS, deriveArret } from './simulation-gps.mjs';

const ecart = (x, ref) => (x - ref) / ref;

test('ciel dégagé : erreur de distance avec filtre < 2 %, nettement meilleure que sans filtre', () => {
  const sim = simuler(SCENARIOS['ciel dégagé (0,8 m blanc + 3 m lent)']);
  const brut = rejouer(sim).resume.distanceM, fil = rejouer(sim, { filtre: true }).resume.distanceM;
  assert.ok(Math.abs(ecart(fil, sim.distanceMesurableM)) < 0.02, `filtre ${fil} m pour ${sim.distanceMesurableM} m`);
  assert.ok(Math.abs(ecart(fil, sim.distanceMesurableM)) < Math.abs(ecart(brut, sim.distanceMesurableM)));
});

test('20 traces simulées en ciel dégagé : erreur moyenne < 1,5 %, pire cas < 3 %', () => {
  const e = [];
  for (let g = 100; g < 120; g++) {
    const sim = simuler({ graine: g, sigmaBlanc: 0.8, sigmaLent: 3 });
    e.push(Math.abs(ecart(rejouer(sim, { filtre: true }).resume.distanceM, sim.distanceMesurableM)));
  }
  const moy = e.reduce((s, x) => s + x, 0) / e.length;
  assert.ok(moy < 0.015, `moyenne ${(moy * 100).toFixed(2)} %`);
  assert.ok(Math.max(...e) < 0.03, `pire ${(Math.max(...e) * 100).toFixed(2)} %`);
});

test('ville et bruit extrême : erreur avec filtre < 5 %', () => {
  for (const nom of ['ville (2 m blanc + 6 m lent)', 'bruit extrême (5 m blanc + 5 m lent)', 'tout ensemble (ville, 2 arrêts, tunnel, sauts)']) {
    const sim = simuler(SCENARIOS[nom]);
    const fil = rejouer(sim, { filtre: true }).resume.distanceM;
    assert.ok(Math.abs(ecart(fil, sim.distanceMesurableM)) < 0.05, `${nom} : ${fil} m pour ${Math.round(sim.distanceMesurableM)} m`);
  }
});

test('arrêts aux feux : la distance ne dérive presque plus (≤ 20 m pour 3 min d’arrêt)', () => {
  const sim = simuler(SCENARIOS['feux rouges (3 arrêts de 60 s)']);
  const brut = rejouer(sim), fil = rejouer(sim, { filtre: true });
  const dB = deriveArret(brut.tr, sim.plagesArret), dF = deriveArret(fil.tr, sim.plagesArret);
  assert.ok(dF <= 20, `dérive ${dF} m`);
  assert.ok(dB > dF * 3, `sans filtre ${dB} m`);
});

test('pause automatique : avec la vitesse Doppler, ≥ 90 % du temps d’arrêt retiré et aucune dérive', () => {
  const sim = simuler(SCENARIOS['tout ensemble + vitesse Doppler de l’appareil']);
  const { tr, resume } = rejouer(sim, { filtre: true, autoPause: true });
  const arretMs = sim.plagesArret.reduce((s, [a, b]) => s + b - a, 0);
  assert.equal(resume.autoPauses, 2);
  assert.ok(resume.pausesMs >= arretMs * 0.9 && resume.pausesMs <= arretMs * 1.1, `${resume.pausesMs} ms pour ${arretMs} ms`);
  assert.equal(Math.round(deriveArret(tr, sim.plagesArret)), 0);
  assert.ok(tr.pauses.every((p) => p.auto && p.fin >= p.debut));
});

test('sans pause automatique, le chrono continue à l’arrêt (choix de l’athlète)', () => {
  const sim = simuler(SCENARIOS['feux rouges (3 arrêts de 60 s)']);
  const { resume } = rejouer(sim, { filtre: true });
  assert.equal(resume.pausesMs, 0);
  assert.equal(resume.autoPauses, 0);
});

test('tunnel : la lacune est notée et sa distance n’est pas inventée', () => {
  const sim = simuler(SCENARIOS['tunnel (45 s sans position)']);
  const { tr, resume } = rejouer(sim, { filtre: true });
  assert.ok(tr.lacunes.some((l) => l.raison === 'signal' && l.fin - l.debut >= 40000));
  assert.ok(resume.distanceM < sim.vraieDistanceM, 'pas de ligne droite comptée');
  assert.ok(Math.abs(ecart(resume.distanceM, sim.distanceMesurableM)) < 0.03);
});

test('sauts : les positions aberrantes sont écartées, aucun point gardé à plus de 30 m du parcours', () => {
  const sim = simuler(SCENARIOS['sauts (6 positions aberrantes de 35 à 150 m)']);
  const propre = simuler({ ...SCENARIOS['sauts (6 positions aberrantes de 35 à 150 m)'], sauts: [] });
  const { tr, resume } = rejouer(sim, { filtre: true });
  assert.ok(resume.rejets.saut + resume.rejets.filtre >= 4, JSON.stringify(resume.rejets));
  const ref = new Map(propre.positions.map((p) => [p.t, p]));
  for (const p of tr.segments.flat()) {
    const r = ref.get(p.t);
    if (r) assert.ok(Math.hypot((p.lat - r.lat) * 111320, (p.lon - r.lon) * 78000) < 30, `point à ${p.t}`);
  }
});

test('filtre : déterministe et sérialisable (reprise après fermeture identique)', () => {
  const sim = simuler(SCENARIOS['ville (2 m blanc + 6 m lent)']);
  const a = T.creerTrace('course', sim.debut, { filtre: true });
  let b = T.creerTrace('course', sim.debut, { filtre: true });
  sim.positions.forEach((p, i) => {
    T.ajouterPosition(a, p);
    if (i === 700) b = JSON.parse(JSON.stringify(b)); // sauvegarde IndexedDB puis relecture
    T.ajouterPosition(b, p);
  });
  T.terminer(a, sim.fin); T.terminer(b, sim.fin);
  assert.deepEqual(T.resumer(a), T.resumer(b));
});

test('filtre : porte statistique et reprise après 3 refus cohérents', () => {
  const f = creerFiltre('course');
  let t = 0;
  for (let i = 0; i < 20; i++) filtrer(f, { t: (t += 1000), lat: 45.5 + i * 3 / 111320, lon: -73.6, acc: 5 });
  assert.equal(filtrer(f, { t: (t += 1000), lat: 45.5 + 20 * 3 / 111320 + 40 / 111320, lon: -73.6, acc: 5 }).etat, 'refus');
  assert.equal(filtrer(f, { t: (t += 1000), lat: 45.5 + 300 / 111320, lon: -73.6, acc: 5 }).etat, 'refus');
  assert.equal(filtrer(f, { t: (t += 1000), lat: 45.5 + 303 / 111320, lon: -73.6, acc: 5 }).etat, 'reprise');
});

test('allure instantanée : environ 5:33/km à 3 m/s, rien à l’arrêt', () => {
  const sim = simuler({ graine: 3, sigmaBlanc: 0.8, sigmaLent: 3, doppler: true, arrets: [{ aM: 1500, dureeS: 60 }] });
  const tr = T.creerTrace('course', sim.debut, { filtre: true });
  let vu = null, aLArret = null;
  for (const p of sim.positions) {
    T.ajouterPosition(tr, p);
    if (p.t - sim.debut === 300000) vu = T.allureInstantanee(tr, p.t);
    if (tr.arret && aLArret === null) aLArret = T.allureInstantanee(tr, p.t);
  }
  assert.ok(vu > 300 && vu < 370, `allure ${vu}`);
  assert.equal(aLArret, null);
  assert.equal(T.allureInstantanee(tr, sim.fin + 60000), null, 'signal trop vieux');
  // Sans vitesse Doppler (certains navigateurs) : estimation du filtre, moins stable mais plausible.
  const sim2 = simuler({ graine: 3, sigmaBlanc: 0.8, sigmaLent: 3 });
  const tr2 = T.creerTrace('course', sim2.debut, { filtre: true });
  const vues = [];
  for (const p of sim2.positions) { T.ajouterPosition(tr2, p); if ((p.t - sim2.debut) % 60000 === 0) vues.push(T.allureInstantanee(tr2, p.t)); }
  const ok = vues.filter((x) => x > 260 && x < 420).length;
  assert.ok(ok >= vues.length * 0.8, `${ok}/${vues.length} relevés plausibles`);
});

test('pause manuelle pendant une pause auto : la pause auto est fermée, aucune double soustraction', () => {
  const sim = simuler({ graine: 4, sigmaBlanc: 0.8, sigmaLent: 3, doppler: true, arrets: [{ aM: 300, dureeS: 120 }] });
  const tr = T.creerTrace('course', sim.debut, { filtre: true, autoPause: true });
  let manuel = null;
  for (const p of sim.positions) {
    if (tr.arret && manuel === null && T.etatArret(tr).auto) { manuel = p.t; T.pause(tr, p.t); }
    if (manuel && p.t === manuel + 30000) T.reprendre(tr, p.t);
    T.ajouterPosition(tr, p);
  }
  T.terminer(tr, sim.fin);
  const r = T.resumer(tr);
  assert.ok(tr.pauses.length >= 2 && tr.pauses.every((p) => p.fin != null));
  assert.equal(r.dureeMs + r.pausesMs, r.ecouleMs);
  for (let i = 1; i < tr.pauses.length; i++) assert.ok(tr.pauses[i].debut >= tr.pauses[i - 1].fin, 'pauses ordonnées sans chevauchement');
});

test('fermeture de l’application (« rechargement ») : non comptée dans l’effort ; arrière-plan : compté et signalé', () => {
  const d = Date.UTC(2026, 10, 30, 12);
  const tr = T.creerTrace('renforcement', d);
  T.noterInterruption(tr, d + 600000, d + 1080000, 'rechargement'); // 8 min fermée
  T.noterInterruption(tr, d + 1200000, d + 1260000, 'arriere-plan');
  T.terminer(tr, d + 1800000);
  const r = T.resumer(tr);
  assert.equal(r.dureeMs, 1800000 - 480000);
  assert.equal(r.interruptions.nb, 2);
  assert.ok(r.raisons.some((x) => x.includes('interrompue')));
});

test('fermeture pendant une pause manuelle : le trou n’est retiré qu’une fois', () => {
  const d = Date.UTC(2026, 10, 30, 12);
  const tr = T.creerTrace('renforcement', d);
  T.pause(tr, d + 300000);
  T.noterInterruption(tr, d + 330000, d + 630000, 'rechargement');
  T.reprendre(tr, d + 700000);
  T.terminer(tr, d + 1000000);
  assert.equal(T.resumer(tr).dureeMs, 1000000 - 400000);
});

test('fréquence cardiaque : bornes, cadence, moyenne et maximum hors pauses, validation serveur', () => {
  const d = Date.UTC(2026, 10, 30, 12);
  const tr = T.creerTrace('course', d);
  assert.equal(T.ajouterFc(tr, d + 500, 20), false, 'sous 25 bpm refusé');
  assert.equal(T.ajouterFc(tr, d + 500, 300), false, 'au-dessus de 250 bpm refusé');
  for (let s = 1; s <= 60; s++) T.ajouterFc(tr, d + s * 1000, 140 + (s % 5));
  assert.equal(T.ajouterFc(tr, d + 60500, 150), false, 'moins d’une seconde après la précédente');
  T.pause(tr, d + 61000);
  assert.equal(T.ajouterFc(tr, d + 62000, 190), false, 'rien pendant la pause');
  T.reprendre(tr, d + 70000);
  T.terminer(tr, d + 90000);
  const r = T.resumer(tr);
  assert.deepEqual(r.fc, { moy: 142, max: 144, nb: 60 });
  const { candidats, dernierBonT, dernierFix, ...envoi } = tr;
  assert.equal(T.validerTrace(envoi).fc.length, 60);
  assert.throws(() => T.validerTrace({ ...envoi, fc: [[d + 1000, 400]] }), /fréquence cardiaque/);
  assert.throws(() => T.validerTrace({ ...envoi, fc: [[d + 2000, 120], [d + 1000, 120]] }), /fréquence cardiaque/);
  assert.throws(() => T.validerTrace({ ...envoi, fc: [[d - 3600e3, 120]] }), /fréquence cardiaque/);
});

test('pause auto activée ou coupée en cours de route', () => {
  const sim = simuler({ graine: 5, sigmaBlanc: 0.8, sigmaLent: 3, doppler: true, arrets: [{ aM: 300, dureeS: 60 }] });
  const tr = T.creerTrace('course', sim.debut, { filtre: true, autoPause: false });
  let regle = false;
  for (const p of sim.positions) {
    T.ajouterPosition(tr, p);
    if (tr.arret && !regle) { regle = true; T.reglerAutoPause(tr, true, p.t); }
  }
  T.terminer(tr, sim.fin);
  assert.equal(tr.pauses.length, 1);
  assert.ok(T.resumer(tr).pausesMs > 40000);
});
