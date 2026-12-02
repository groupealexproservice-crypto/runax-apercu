// Réussites et bilan de la semaine : uniquement à partir de sorties réelles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reussites, nouvellesReussites, bilanSemaine, compteurs, recordsBattus, texteCelebration } from '../shared/reussites.mjs';
import { ajouterJours } from '../shared/dates.mjs';

const sortie = (jour, distanceM, sport = 'course', extra = {}) => ({ id: `${jour}-${distanceM}`, jour, sport, distanceM, dureeMs: distanceM * 360, complet: true, ...extra });

test('réussites : distances d’une traite, cumul, régularité ; doublons et sorties incomplètes exclus', () => {
  const acts = [];
  for (let i = 0; i < 5; i++) acts.push(sortie(ajouterJours('2026-11-02', i * 7), 6000));
  acts.push(sortie('2026-11-30', 10500));
  acts.push(sortie('2026-12-01', 30000, 'velo'));
  acts.push(sortie('2026-12-02', 25000, 'course', { aVerifier: true }));
  acts.push(sortie('2026-12-03', 22000, 'course', { complet: false }));
  const r = Object.fromEntries(reussites(acts).map((x) => [x.id, x]));
  assert.equal(r['premiere-sortie'].obtenue, true);
  assert.equal(r['course-10k'].obtenue, true);
  assert.equal(r['course-semi'].obtenue, false, 'ni un doublon, ni une sortie incomplète ne compte');
  // Cumul couru : 5 × 6 + 10,5 + 22 (incomplète : distance mesurée quand même) = 62,5 km ; le vélo ne compte pas.
  assert.equal(r['cumul-50'].obtenue, true);
  assert.equal(compteurs(acts).distanceM, 62500);
  assert.equal(r['serie-4'].obtenue, true);
  assert.equal(compteurs(acts).serieMax, 5);
  assert.equal(r['cumul-100'].progression, 0.625);
});

test('nouvelles réussites et bilan de la semaine comparé à la précédente', () => {
  const avant = [sortie('2026-11-24', 4000)];
  const apres = [...avant, sortie('2026-11-30', 5200)];
  assert.deepEqual(nouvellesReussites(avant, apres).map((x) => x.id), ['course-5k']);
  const b = bilanSemaine(apres, '2026-11-30');
  assert.equal(b.nb, 1);
  assert.equal(b.distanceM, 5200);
  assert.equal(b.precedente.distanceM, 4000);
  assert.equal(b.ecartDistanceM, 1200);
  assert.equal(b.serie, 2);
  assert.deepEqual(b.reussites.map((x) => x.id), ['course-5k']);
  assert.deepEqual(b.records, [], 'pas d’effort mesuré dans ces résumés : aucun record inventé');
});

test('records battus : seulement une amélioration d’un record existant, jamais un doublon', () => {
  const a = (id, ms5k, extra = {}) => ({ id, jour: '2026-11-20', sport: 'course', distanceM: 5000, dureeMs: ms5k, complet: true, efforts: { 5000: ms5k }, ...extra });
  const avant = [a('x', 1500000)];
  assert.deepEqual(recordsBattus([], [a('y', 1450000)], 'y'), [], 'un premier temps n’est pas annoncé comme record battu');
  assert.deepEqual(recordsBattus(avant, [...avant, a('y', 1520000)], 'y'), []);
  const battus = recordsBattus(avant, [...avant, a('y', 1450000)], 'y');
  assert.equal(battus.length, 1);
  assert.equal(battus[0].ancienMs, 1500000);
  assert.deepEqual(recordsBattus(avant, [...avant, a('z', 1400000, { aVerifier: true })], 'z'), []);
  assert.equal(texteCelebration(battus, []), 'Nouveau record : 5 km en 24:10');
  assert.equal(texteCelebration([], []), null);
});

// ── Serveur : une notification par sortie récente qui bat un record ou débloque une réussite ──
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';

test('notification « Nouveau record » : sortie récente seulement, jamais pour une archive ni un doublon possible', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-reussites-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0' }, journal: { log: () => {}, error: () => {} }, horloge: () => Date.UTC(2026, 11, 3, 18) });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const r = await fetch(base + chemin, { method: methode, headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  const sortie = async (debut, vitesse, secondes = 1800) => {
    const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ debut, vitesse, secondes });
    const r = await req('POST', '/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive (test)' });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
    return r.corps.activite;
  };
  const notifs = async () => (await req('GET', '/api/notifications')).corps.filter((n) => n.type === 'reussite');
  try {
    await req('POST', '/api/inscription', { nom: 'Réussite Test', courriel: 'reussite@exemple.test', motDePasse: 'motdepasse1', conditions: true });
    const jour = (j) => Date.UTC(2026, 10, j, 12);
    const a1 = await sortie(jour(30), 3); // 5,4 km
    let n = await notifs();
    assert.equal(n.length, 1);
    assert.equal(n[0].texte, 'Nouvelles réussites : Première sortie · Premier 5 km');
    assert.equal(n[0].lien, `#/activite/${a1.id}`);
    // Plus rapide : records battus (un premier temps n'était pas annoncé comme « battu »).
    const a2 = await sortie(Date.UTC(2026, 11, 1, 12), 3.5);
    n = await notifs();
    assert.equal(n.length, 2);
    assert.match(n[0].texte, /^Nouveaux records : 400 m en .* · 1 km en .* · 1 mille en .* \(\+1\)$/);
    assert.equal(n[0].lien, `#/activite/${a2.id}`);
    // Plus lente : rien.
    await sortie(Date.UTC(2026, 11, 2, 12), 2.8);
    // Archive (plus de 7 jours) plus rapide : records mis à jour en silence.
    await sortie(jour(1), 4);
    // Même séance venue d'une autre source (doublon possible), encore plus rapide : rien.
    await sortie(Date.UTC(2026, 11, 2, 12) + 60e3, 4.5);
    assert.equal((await notifs()).length, 2);
  } finally { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); }
});
