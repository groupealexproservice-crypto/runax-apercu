// Effort ressenti et charge d'entraînement : calculs, validation, enregistrement privé.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { effortValide, chargeSortie, chargeHebdo, tendanceCharge, texteTendance } from '../shared/charge.mjs';
import { ajouterJours } from '../shared/dates.mjs';

const sortie = (jour, minutes, effort, extra = {}) => ({ id: `${jour}-${minutes}`, jour, dureeMs: minutes * 60000, effort, ...extra });

test('effort ressenti : validation et charge d’une sortie', () => {
  assert.equal(effortValide(null), null);
  assert.equal(effortValide(''), null);
  assert.equal(effortValide(7), 7);
  assert.equal(effortValide('4'), 4);
  assert.equal(effortValide(0), undefined);
  assert.equal(effortValide(11), undefined);
  assert.equal(effortValide(6.5), undefined);
  assert.equal(chargeSortie(sortie('2026-12-01', 45, 6)), 270);
  assert.equal(chargeSortie(sortie('2026-12-01', 45, null)), null, 'sans effort noté, aucune charge inventée');
});

test('charge par semaine et tendance (7 jours contre moyenne de 4 semaines)', () => {
  const auj = '2026-12-02'; // mercredi
  const acts = [];
  // Trois semaines régulières : 3 sorties de 40 min à 5/10 (600 pts par semaine).
  for (let s = 1; s <= 3; s++) for (const d of [0, 2, 4]) acts.push(sortie(ajouterJours(auj, -7 * s - d), 40, 5));
  acts.push(sortie(ajouterJours(auj, -1), 40, 5, { aVerifier: true })); // doublon possible : ignoré
  acts.push(sortie(ajouterJours(auj, -2), 30, null)); // non notée : ignorée
  let t = tendanceCharge(acts, auj);
  assert.equal(t.semainesNotees, 3);
  assert.equal(t.aigue, 0);
  assert.equal(t.niveau, 'baisse');
  // Semaine en cours très chargée : 2 sorties de 90 min à 8/10.
  acts.push(sortie(ajouterJours(auj, -1), 90, 8), sortie(auj, 90, 8));
  t = tendanceCharge(acts, auj);
  assert.equal(t.aigue, 1440);
  assert.equal(t.chronique, Math.round((1800 + 1440) / 4));
  assert.equal(t.niveau, 'hausse-forte');
  assert.match(texteTendance(t), /nettement au-dessus/);
  assert.doesNotMatch(texteTendance(t), /blessure|diagnostic/i, 'information, pas de diagnostic');
  const h = chargeHebdo(acts, auj, { semaines: 4 });
  assert.equal(h.length, 4);
  assert.equal(h[3].enCours, true);
  assert.equal(h[3].lundi, '2026-11-30');
  assert.equal(h[3].sansEffort, 1);
  assert.equal(h[3].charge, 1440, 'semaine en cours : lundi 30 nov. au dimanche 6 déc.');
  assert.match(texteTendance(tendanceCharge([sortie(auj, 30, 5)], auj)), /au moins trois semaines/);
});

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-charge-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const r = await fetch(base + chemin, { method: methode, headers: { 'X-Runax': '1', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), patch: (c, b) => req('PATCH', c, b) };
}

test('API : effort enregistré avec la sortie, modifiable, retiré, validé', async () => {
  const c = client();
  await c.post('/api/inscription', { nom: 'Effort test', courriel: 'effort@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ secondes: 1200, vitesse: 3, debut: Date.UTC(2026, 10, 20, 12) });
  const refus = await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive (test)', effort: 12 });
  assert.equal(refus.statut, 400);
  assert.equal(refus.corps.details.effort, 'De 1 à 10.');
  const ok = await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive (test)', effort: 6 });
  assert.equal(ok.statut, 201, JSON.stringify(ok.corps));
  const id = ok.corps.activite.id;
  assert.equal(ok.corps.activite.effort, 6);
  assert.equal((await c.get(`/api/activites/${id}`)).corps.effort, 6);
  assert.equal((await c.patch(`/api/activites/${id}`, { effort: 8 })).statut, 200);
  assert.equal((await c.get('/api/activites')).corps.find((a) => a.id === id).effort, 8);
  assert.equal((await c.patch(`/api/activites/${id}`, { effort: 0 })).statut, 400);
  assert.equal((await c.patch(`/api/activites/${id}`, { titre: 'Autre titre (test)' })).statut, 200);
  assert.equal((await c.get(`/api/activites/${id}`)).corps.effort, 8, 'un autre changement garde la note');
  assert.equal((await c.patch(`/api/activites/${id}`, { effort: null })).statut, 200);
  assert.equal((await c.get(`/api/activites/${id}`)).corps.effort, null);
});
