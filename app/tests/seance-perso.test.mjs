// Séances personnelles : validation, étapes guidées, saisie rapide, API privée.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { validerSeancePerso, etapesSeancePerso, analyserSaisieRapide, resumeSeancePerso, MODELES_PERSO, dureeCourteS } from '../shared/seance-perso.mjs';
import { totalEtapes, avancerGuidage, creerGuidage } from '../shared/seances.mjs';

test('saisie rapide : formats courants de répétitions', () => {
  const r = (s) => analyserSaisieRapide(s);
  assert.deepEqual(r("6x800 r2'"), { genre: 'repetitions', n: 6, effort: { mesure: 'distance', valeur: 800 }, recup: { mesure: 'duree', valeur: 120, marche: false }, libelle: null, consigne: null });
  assert.deepEqual(r("10 × 1' r 1'").effort, { mesure: 'duree', valeur: 60 });
  assert.deepEqual(r('5x1000m r90s').recup, { mesure: 'duree', valeur: 90, marche: false });
  assert.deepEqual(r('3x2km r3min').effort, { mesure: 'distance', valeur: 2000 });
  assert.equal(r('8x30s r30s marche').recup.marche, true);
  assert.deepEqual(r('4 x 1,5 km r 2,5 min').recup, { mesure: 'duree', valeur: 150, marche: false });
  assert.equal(r('6x800').recup, null, 'sans récupération');
  assert.deepEqual(r('10x1 r1').effort, { mesure: 'duree', valeur: 60 }, 'sans unité et petit nombre : minutes');
  assert.deepEqual(r("8x400 r1'30").recup, { mesure: 'duree', valeur: 90, marche: false }, 'minutes et secondes');
  assert.deepEqual(r("5x3'30 r1'").effort, { mesure: 'duree', valeur: 210 });
  assert.equal(r('n’importe quoi'), null);
  assert.equal(r('60x400'), null, 'plus de 50 répétitions');
});

test('validation : champs nommés, bornes, séance trop longue', () => {
  const { erreurs } = validerSeancePerso({ nom: ' ', type: 'velo', blocs: [{ genre: 'repetitions', n: 0, effort: { mesure: 'distance', valeur: 10 } }, { genre: 'inconnu' }] });
  assert.ok(erreurs.nom && erreurs.type && erreurs['blocs.0.n'] && erreurs['blocs.0.effort'] && erreurs['blocs.1']);
  assert.ok(validerSeancePerso({ nom: 'x', type: 'facile', blocs: [] }).erreurs.blocs);
  const long = validerSeancePerso({ nom: 'Trop', type: 'longue', blocs: [{ genre: 'course', mesure: 'duree', valeur: 4 * 3600 }, { genre: 'course', mesure: 'duree', valeur: 4 * 3600 }] });
  assert.match(long.erreurs.blocs, /6 h/);
  const ok = validerSeancePerso({ nom: '  6 × 800 m ', type: 'piste', blocs: MODELES_PERSO[1].blocs });
  assert.deepEqual(ok.erreurs, {});
  assert.equal(ok.valeur.nom, '6 × 800 m');
});

test('étapes guidées : répétitions, récupérations entre elles seulement, guidage', () => {
  const { valeur } = validerSeancePerso({ nom: 'Piste', type: 'piste', blocs: MODELES_PERSO[1].blocs });
  const etapes = etapesSeancePerso(valeur);
  assert.equal(etapes.length, 1 + 6 + 5 + 1);
  assert.equal(etapes.filter((e) => e.nature === 'effort').length, 6);
  assert.deepEqual(etapes[1].repetition, { n: 1, total: 6 });
  assert.equal(etapes[11].nature, 'effort');
  assert.equal(etapes[12].nature, 'retour');
  assert.deepEqual(totalEtapes(etapes), { dureeS: 900 + 5 * 120 + 600, distanceM: 4800 });
  assert.equal(resumeSeancePerso(valeur), 'Éch. 15 min · 6 × 800 m r 2 min · Retour 10 min');
  // Le moteur de guidage existant les fait avancer comme une séance RUNAX.
  const g = creerGuidage(etapes);
  const evts = avancerGuidage(g, 900 * 1000, 2500);
  assert.equal(evts[0].etape.libelle, 'Effort');
  assert.equal(dureeCourteS(5400), '1 h 30');
});

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-seance-perso-'));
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
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b), del: (c) => req('DELETE', c) };
}
async function compte(nom, courriel) { const c = client(); await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true }); return c; }

test('API : création, liste, modification, utilisation, droits, export, suppression', async () => {
  const anonyme = client();
  assert.equal((await anonyme.get('/api/seances-perso')).statut, 401);
  const a = await compte('Athlète test', 'seance-a@exemple.test');
  const b = await compte('Autre test', 'seance-b@exemple.test');

  const refus = await a.post('/api/seances-perso', { nom: '', type: 'piste', blocs: [{ genre: 'repetitions', n: 6, effort: { mesure: 'distance', valeur: 20 } }] });
  assert.equal(refus.statut, 400);
  assert.ok(refus.corps.details.nom && refus.corps.details['blocs.0.effort'], 'erreurs par champ');

  const cree = await a.post('/api/seances-perso', { nom: '6 × 800 m (test)', type: 'piste', blocs: MODELES_PERSO[1].blocs });
  assert.equal(cree.statut, 201, JSON.stringify(cree.corps));
  const id = cree.corps.seance.id;
  await a.post('/api/seances-perso', { nom: '3 × 10 min (test)', type: 'tempo', blocs: MODELES_PERSO[2].blocs });

  assert.equal((await b.get(`/api/seances-perso/${id}`)).statut, 404, 'séance privée');
  assert.equal((await b.put(`/api/seances-perso/${id}`, { nom: 'x', type: 'piste', blocs: MODELES_PERSO[1].blocs })).statut, 404);
  assert.equal((await b.del(`/api/seances-perso/${id}`)).statut, 404);
  assert.equal((await b.get('/api/seances-perso')).corps.seances.length, 0);

  const modif = await a.put(`/api/seances-perso/${id}`, { nom: '8 × 400 m (test)', type: 'piste', blocs: [MODELES_PERSO[1].blocs[0], analyserSaisieRapide("8x400 r1'30"), MODELES_PERSO[1].blocs[2]] });
  assert.equal(modif.statut, 200, JSON.stringify(modif.corps));
  assert.equal(modif.corps.seance.blocs[1].recup.valeur, 90);

  assert.equal((await a.post(`/api/seances-perso/${id}/utilisee`)).statut, 200);
  const liste = (await a.get('/api/seances-perso')).corps.seances;
  assert.equal(liste.length, 2);
  assert.equal(liste[0].id, id, 'la séance utilisée récemment passe en tête');
  assert.equal(liste[0].utilisations, 1);

  const exp = (await a.get('/api/mes-donnees')).corps;
  assert.equal(exp.seancesPerso.length, 2);

  assert.equal((await a.del(`/api/seances-perso/${id}`)).statut, 200);
  assert.equal((await a.get(`/api/seances-perso/${id}`)).statut, 404);
});
