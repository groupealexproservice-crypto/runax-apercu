// Compétition en direct : dossards, import des passages du chronométreur partenaire (jeton de test),
// classement provisoire puis officiel, corrections, résultat officiel confirmé dans le plan.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { ajouterJours } from '../shared/dates.mjs';
import { classer } from '../server/routes-competition.mjs';

const JETON = 'jeton-chrono-de-test';
let app, base, dossier, maintenant;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-competition-'));
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_ADMINS: 'orga@exemple.test', RUNAX_CHRONO_JETON: JETON }, journal: { log: () => {}, error: () => {} }, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps, entetes = { 'X-Runax': '1' }) => {
    const h = { ...entetes, 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}
async function compte(nom, courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  return c;
}
const partenaire = (id, corps, jeton = JETON) => fetch(`${base}/api/partenaires/chrono/${id}/passages`, { method: 'POST', body: JSON.stringify(corps), headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) } })
  .then(async (r) => ({ statut: r.status, corps: await r.json() }));
const cle = () => `t-${crypto.randomUUID()}`;
const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };

test('classement : point le plus avancé, puis temps ; hors course à part ; écart au premier du point', () => {
  const points = [{ id: 'km5', ordre: 0 }, { id: 'arr', ordre: 1 }];
  const dossards = ['1', '2', '3', '4'].map((n) => ({ numero: n, statut: n === '4' ? 'dnf' : 'inscrit' }));
  const passages = [
    { numero: '1', point_id: 'km5', temps_ms: 1500e3 }, { numero: '1', point_id: 'arr', temps_ms: 3000e3 },
    { numero: '2', point_id: 'km5', temps_ms: 1400e3 },
    { numero: '3', point_id: 'km5', temps_ms: 1450e3 }, { numero: '3', point_id: 'arr', temps_ms: 2950e3 },
    { numero: '4', point_id: 'km5', temps_ms: 1300e3 },
  ];
  const { classes, autres } = classer(points, dossards, passages);
  assert.deepEqual(classes.map((l) => [l.numero, l.rang, l.statut, l.ecartMs]), [['3', 1, 'arrive', 0], ['1', 2, 'arrive', 50e3], ['2', 3, 'en_course', 0]]);
  assert.deepEqual(autres.map((l) => [l.numero, l.statut]), [['4', 'dnf']]);
});

test('compétition en direct : de l’inscription au résultat officiel confirmé dans le plan', async () => {
  const orga = await compte('Orga Test', 'orga@exemple.test');
  const lea = await compte('Léa Test', 'lea@exemple.test');
  const max = await compte('Max Test', 'max@exemple.test');
  const nina = await compte('Nina Test', 'nina@exemple.test');
  const curieux = client();
  // Plan de Léa, puis course ajoutée le dimanche de S3.
  await lea.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const plan = (await lea.post('/api/plan', { questionnaire: q5k, cle: cle() })).corps.plan;
  const date = ajouterJours(plan.semaines[2].debut, 6);
  const depart = Date.parse(`${date}T14:00:00Z`); // 9 h à Montréal
  const ev = await orga.post('/api/evenements', { type: 'evenement', titre: '10 km du parc (test)', debut: depart, lieu: 'Parc (test)', distanceKm: 10 });
  assert.equal(ev.statut, 201, JSON.stringify(ev.corps));
  for (const c of [lea, max, nina]) assert.equal((await c.post(`/api/evenements/${ev.corps.id}/inscription`, {})).corps.statut, 'inscrit');
  const ajout = await lea.post('/api/plan/courses', { course: { nom: '10 km du parc (test)', date, fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'finir' }, versionAttendue: 1, cle: cle(), accepterConflits: true });
  assert.equal(ajout.statut, 200, JSON.stringify(ajout.corps));
  const idCourse = toutesSeances(ajout.corps.plan).find((s) => s.type === 'competition' && s.date === date).id;

  // Organisation : parcours, chronométreur, dossards (comptes inscrits seulement).
  assert.equal((await lea.post(`/api/evenements/${ev.corps.id}/competition`, {})).statut, 403);
  const cp = await orga.post(`/api/evenements/${ev.corps.id}/competition`, { distanceM: 10000, chronometreur: 'Chrono partenaire (test)', points: [{ id: 'km5', nom: '5 km', distanceM: 5000 }, { id: 'arrivee', nom: 'Arrivée', distanceM: 10000 }] });
  assert.equal(cp.statut, 201, JSON.stringify(cp.corps));
  const id = cp.corps.id;
  const ds = await orga.post(`/api/competitions/${id}/dossards`, { dossards: [{ numero: '101', courriel: 'lea@exemple.test' }, { numero: '102', courriel: 'max@exemple.test' }, { numero: '103', courriel: 'nina@exemple.test' }, { numero: '104', courriel: 'orga@exemple.test' }] });
  assert.equal(ds.corps.ok, 3);
  assert.equal(ds.corps.refus[0].raison, 'Compte non inscrit à cet événement.');
  assert.equal((await curieux.get(`/api/competitions/${id}/direct`)).statut, 404, 'pas de direct avant le départ');

  // Partenaire : jeton obligatoire, compétition lancée.
  assert.equal((await partenaire(id, { passages: [] }, null)).statut, 401);
  assert.equal((await partenaire(id, { passages: [] }, 'faux')).statut, 401);
  assert.equal((await partenaire(id, { passages: [] })).statut, 409);
  assert.equal((await orga.post(`/api/competitions/${id}/statut`, { statut: 'officiel' })).statut, 409, 'pas de saut d’étape');
  assert.equal((await orga.post(`/api/competitions/${id}/statut`, { statut: 'en_cours' })).statut, 200);
  const lot = { passages: [
    { id: 'p1', dossard: '101', point: 'km5', tempsMs: 1500e3 }, { id: 'p2', dossard: '102', point: 'km5', tempsMs: 1490e3 },
    { id: 'p3', dossard: '103', point: 'km5', tempsMs: 1600e3 }, { id: 'p4', dossard: '101', point: 'arrivee', tempsMs: 3000e3 },
    { id: 'p5', dossard: '102', point: 'arrivee', tempsMs: 3100e3 }, { id: 'p6', dossard: '999', point: 'arrivee', tempsMs: 2900e3 },
    { id: 'p7', dossard: '101', point: 'km8', tempsMs: 2400e3 }, { id: 'p8', dossard: '101', point: 'arrivee', tempsMs: -5 },
  ], statuts: [{ dossard: '103', statut: 'dnf' }] };
  const imp = await partenaire(id, lot);
  assert.equal(imp.statut, 200, JSON.stringify(imp.corps));
  assert.deepEqual([imp.corps.acceptes, imp.corps.refuses.length], [6, 2]);
  // Rejeu identique : rien de neuf ; même identifiant avec un autre temps : conflit.
  const rejeu = await partenaire(id, { passages: [lot.passages[0], { ...lot.passages[1], tempsMs: 1495e3 }] });
  assert.deepEqual([rejeu.corps.acceptes, rejeu.corps.deja, rejeu.corps.conflits.length], [0, 1, 1]);

  // Direct public : temps provisoires, source affichée, noms masqués sans accord.
  let v = (await curieux.get(`/api/competitions/${id}/direct`)).corps;
  assert.match(v.source, /provisoires du chronométreur Chrono partenaire \(test\)/);
  assert.deepEqual(v.classement.map((l) => [l.rang, l.dossard, l.nom, l.statut]), [[1, '999', null, 'arrive'], [2, '101', null, 'arrive'], [3, '102', null, 'arrive']]);
  assert.deepEqual(v.horsClassement.map((l) => [l.dossard, l.statut]), [['103', 'dnf']]);
  assert.equal(JSON.stringify(v).includes('@'), false);
  // Léa choisit d'apparaître ; elle se voit toujours elle-même.
  assert.equal((await lea.post(`/api/competitions/${id}/visibilite`, { public: true })).statut, 200);
  v = (await curieux.get(`/api/competitions/${id}/direct`)).corps;
  assert.equal(v.classement[1].nom, 'Léa Test');
  assert.equal((await max.get(`/api/competitions/${id}/direct`)).corps.classement[2].nom, 'Max Test');
  assert.equal(v.classement[2].nom, null);

  // Corrections : ouvertes avec le provisoire, traitées par l'organisation.
  assert.equal((await max.post(`/api/competitions/${id}/corrections`, { motif: 'Mon temps à 5 km semble faux.' })).statut, 409);
  await orga.post(`/api/competitions/${id}/statut`, { statut: 'provisoire' });
  const corr = await max.post(`/api/competitions/${id}/corrections`, { motif: 'Arrivée en 50:40 selon ma montre.' });
  assert.equal(corr.statut, 201);
  assert.equal((await curieux.post(`/api/competitions/${id}/corrections`, { motif: 'xxxxxxx' })).statut, 401);
  const liste = (await orga.get(`/api/competitions/${id}/corrections`)).corps;
  assert.equal(liste[0].dossard, '102');
  assert.equal((await orga.post(`/api/corrections/${liste[0].id}`, { decision: 'acceptee', reponse: 'Transmis au chronométreur.' })).statut, 200);

  // Officiel : plus d'import sans correction explicite ; la correction est datée.
  assert.equal((await lea.post(`/api/plan/courses/${encodeURIComponent(idCourse)}/resultat`, { competitionId: id, versionAttendue: 2, cle: cle() })).statut >= 400, true, 'pas avant l’officiel');
  await orga.post(`/api/competitions/${id}/statut`, { statut: 'officiel' });
  assert.equal((await partenaire(id, { passages: [{ id: 'p5', dossard: '102', point: 'arrivee', tempsMs: 3040e3 }] })).statut, 409);
  const cor = await partenaire(id, { correction: true, passages: [{ id: 'p5', dossard: '102', point: 'arrivee', tempsMs: 3040e3 }] });
  assert.equal(cor.corps.corriges, 1);
  v = (await curieux.get(`/api/competitions/${id}/direct`)).corps;
  assert.match(v.source, /^Résultats officiels/);
  assert.ok(v.corrigeLe);
  assert.equal(v.classement[2].tempsMs, 3040e3);

  // Résultat officiel proposé à Léa, puis confirmé dans son plan (temps et statut du chronométreur).
  const moi = (await lea.get(`/api/competitions/${id}/moi`)).corps;
  assert.deepEqual([moi.dossard, moi.rang, moi.resultat.statut, moi.resultat.tempsS, moi.resultat.source], ['101', 2, 'terminee', 3000, 'officiel']);
  assert.deepEqual(moi.passages.map((p) => p.point), ['5 km', 'Arrivée']);
  maintenant = Date.parse(`${ajouterJours(date, 1)}T15:00:00Z`);
  const conf = await lea.post(`/api/plan/courses/${encodeURIComponent(idCourse)}/resultat`, { competitionId: id, statut: 'terminee', tempsS: 1, chrono: { chronometreur: 'inventé' }, versionAttendue: 2, cle: cle() });
  assert.equal(conf.statut, 200, JSON.stringify(conf.corps));
  const s = toutesSeances(conf.corps.plan).find((x) => x.id === idCourse);
  assert.deepEqual([s.resultat.statut, s.resultat.tempsS, s.resultat.source, s.resultat.chrono.chronometreur, s.resultat.chrono.dossard], ['terminee', 3000, 'officiel', 'Chrono partenaire (test)', '101']);
  // Nina (abandon) : résultat « abandon » ; une personne sans dossard n'a rien.
  assert.equal((await nina.get(`/api/competitions/${id}/moi`)).corps.resultat.statut, 'abandon');
  assert.equal((await orga.get(`/api/competitions/${id}/moi`)).corps.dossard, null);
  // L'événement pointe vers le direct.
  assert.deepEqual((await lea.get(`/api/evenements/${ev.corps.id}`)).corps.competition, { id, statut: 'officiel' });
});
