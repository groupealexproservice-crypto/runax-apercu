// Lot 2 : fiabilité des sorties (doublons, une sortie comptée une fois), carnet de séries,
// ajustements de séance, quota au déplacement, agenda .ics révocable. Comptes de test fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { versUtc, calendrierIcs } from '../shared/agenda.mjs';
import { totaux, comptees } from '../shared/stats.mjs';
import { genererPlan, toutesSeances } from '../shared/plan.mjs';
import { ajouterJours, jourSemaine } from '../shared/dates.mjs';

let app, base, dossier;
let maintenant = Date.parse('2026-12-01T15:00:00Z');
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-lot2-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_SANS_GARDE_DEMARRAGE: '1' }, journal: { log: () => {}, error: () => {} }, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps, { brut = false, sansCookie = false } = {}) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie && !sansCookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, type: r.headers.get('content-type'), corps: brut ? await r.text() : await r.json() };
  };
  return { req, get: (c, o) => req('GET', c, undefined, o), post: (c, b) => req('POST', c, b ?? {}), patch: (c, b) => req('PATCH', c, b), put: (c, b) => req('PUT', c, b), del: (c) => req('DELETE', c) };
}
async function compte(courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom: 'Essai Lot2', courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  return c;
}
const trace = (o) => { const { candidats, dernierBonT, dernierFix, ...t } = courseFictive(o); return t; };

test('doublons : même fichier une seule fois ; même séance d’une autre source « à vérifier », comptée une fois', async () => {
  const c = await compte('doublons@exemple.test');
  const debut = Date.parse('2026-11-30T12:00:00Z');
  const t = trace({ secondes: 1800, debut });
  const a1 = await c.post('/api/activites', { id: crypto.randomUUID(), trace: t, titre: 'Sortie téléphone (test)', source: 'gps' });
  assert.equal(a1.statut, 201);
  // Même trace renvoyée avec un autre identifiant (fichier importé deux fois) : aucune nouvelle sortie.
  const bis = await c.post('/api/activites', { id: crypto.randomUUID(), trace: t, titre: 'Réimport (test)', source: 'gpx' });
  assert.equal(bis.corps.deja, true);
  assert.equal(bis.corps.activite.id, a1.corps.activite.id);
  // Même séance enregistrée par une montre (trace un peu différente) : à vérifier.
  const montre = await c.post('/api/activites', { id: crypto.randomUUID(), trace: trace({ secondes: 1750, debut: debut + 20000, vitesse: 3.05 }), titre: 'Sortie montre (test)', source: 'gpx' });
  assert.equal(montre.statut, 201);
  assert.equal(montre.corps.activite.aVerifier, true);
  assert.equal(montre.corps.activite.doublonDe, a1.corps.activite.id);
  const liste = (await c.get('/api/activites')).corps;
  assert.equal(liste.length, 2);
  assert.equal(comptees(liste).length, 1, 'une sortie acceptée compte une seule fois');
  assert.equal(totaux(liste, '2026-12-01').nb ?? comptees(liste).length, 1);
  // Une sortie d'un autre sport au même moment n'est pas un doublon.
  const velo = await c.post('/api/activites', { id: crypto.randomUUID(), trace: trace({ secondes: 1800, debut, sport: 'velo', vitesse: 6 }), titre: 'Vélo (test)' });
  assert.equal(velo.corps.activite.aVerifier, false);
  // Choix de l'athlète : garder la montre, la sortie téléphone disparaît.
  const det = (await c.get(`/api/activites/${montre.corps.activite.id}`)).corps;
  assert.equal(det.doublon.id, a1.corps.activite.id);
  const choix = await c.post(`/api/activites/${montre.corps.activite.id}/rapprochement`, { choix: 'garder_celle_ci' });
  assert.deepEqual(choix.corps.garde, [montre.corps.activite.id]);
  const apres = (await c.get('/api/activites')).corps.filter((a) => a.sport === 'course');
  assert.equal(apres.length, 1);
  assert.equal(apres[0].aVerifier, false);
  assert.equal((await c.get(`/api/activites/${a1.corps.activite.id}`)).statut, 404);
});

test('carnet de séries : enregistré avec la sortie, validé côté serveur', async () => {
  const c = await compte('series@exemple.test');
  const t = { ...trace({ secondes: 900, debut: Date.parse('2026-11-29T18:00:00Z') }), sport: 'renforcement', gps: false, segments: [[]] };
  const ko = await c.post('/api/activites', { id: crypto.randomUUID(), trace: t, titre: 'Force (test)', series: [{ exercice: 'Squat', repetitions: 0 }] });
  assert.equal(ko.statut, 400);
  const ok = await c.post('/api/activites', { id: crypto.randomUUID(), trace: t, titre: 'Force (test)', series: [{ exercice: 'Squat', repetitions: 8, chargeKg: 20 }, { exercice: 'Pont fessier', repetitions: 10, chargeKg: '' }] });
  assert.equal(ok.statut, 201, JSON.stringify(ok.corps));
  const d = (await c.get(`/api/activites/${ok.corps.activite.id}`)).corps;
  assert.deepEqual(d.series, [{ exercice: 'Squat', repetitions: 8, chargeKg: 20 }, { exercice: 'Pont fessier', repetitions: 10, chargeKg: null }]);
});

const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } };
const cle = () => `cle-${crypto.randomUUID()}`;

test('séance : version courte ou repos (fatigue), jamais une sortie de plus ; quota au déplacement', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = await compte('ajuster@exemple.test');
  const plan = (await c.post('/api/plan', { questionnaire: q5k, cle: cle() })).corps.plan;
  const s = plan.semaines[2].seances[0];
  const court = await c.post(`/api/plan/seances/${encodeURIComponent(s.id)}/ajuster`, { action: 'raccourcir', raison: 'fatigue', versionAttendue: 1, cle: cle() });
  assert.equal(court.statut, 200, JSON.stringify(court.corps));
  const s2 = toutesSeances(court.corps.plan).find((x) => x.id === s.id);
  assert.ok(s2.dureeMin < s.dureeMin && /version courte/.test(s2.libelle));
  const t = plan.semaines[2].seances[1];
  const repos = await c.post(`/api/plan/seances/${encodeURIComponent(t.id)}/ajuster`, { action: 'repos', raison: 'indisponible', versionAttendue: 2, cle: cle() });
  assert.equal(repos.statut, 200);
  assert.equal(repos.corps.plan.semaines[2].seances.length, 2);
  // Une séance passée ne s'ajuste pas.
  maintenant = Date.parse('2027-01-20T15:00:00Z');
  const passee = plan.semaines[3].seances[0];
  assert.equal((await c.post(`/api/plan/seances/${encodeURIComponent(passee.id)}/ajuster`, { action: 'repos', versionAttendue: 3, cle: cle() })).statut, 400);
  // Déplacer une séance dans une semaine qui compte déjà trois sorties : refusé.
  const p = (await c.get('/api/plan')).corps.plan;
  const sem = p.semaines.find((w) => w.seances.length === 3 && w.debut > '2027-02-01');
  const autreSem = p.semaines[p.semaines.indexOf(sem) + 1];
  const libre = [0, 1, 2, 3, 4, 5, 6].map((j) => ajouterJours(sem.debut, j)).find((d) => !sem.seances.some((x) => x.date === d));
  const dep = await c.post('/api/plan/deplacer', { seanceId: autreSem.seances[0].id, date: libre, versionAttendue: 3, cle: cle() });
  assert.equal(dep.statut, 400);
  assert.match(dep.corps.message, /déjà 3 sorties/);
});

test('agenda .ics : séances BENEX ATHLETIC seulement, UID stables, fuseau de la course, lien révocable', async () => {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const c = await compte('agenda@exemple.test');
  let plan = (await c.post('/api/plan', { questionnaire: q5k, cle: cle() })).corps.plan;
  // Course avec heure et fuseau (avril : heure avancée de l'Est, UTC−4).
  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  const date = ajouterJours(plan.semaines[20].debut, 6);
  const course = { nom: '10 km (test)', date, heure: '09:00', fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'finir' };
  plan = (await c.post('/api/plan/courses', { course, versionAttendue: 1, cle: cle() })).corps.plan;
  assert.equal((await c.get('/api/calendrier/inconnu.ics', { brut: true, sansCookie: true })).statut, 404);
  const { url } = (await c.post('/api/plan/calendrier')).corps;
  assert.match(url, /^https:\/\/app\.exemple\.test\/api\/calendrier\/[\w-]+\.ics$/);
  const chemin = new URL(url).pathname;
  const r1 = await c.get(chemin, { brut: true, sansCookie: true });
  assert.equal(r1.statut, 200);
  assert.match(r1.type, /text\/calendar/);
  const ics = r1.corps;
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  for (const ligne of ics.split('\r\n')) assert.ok(new TextEncoder().encode(ligne).length <= 75, ligne);
  const idCourse = toutesSeances(plan).find((s) => s.type === 'competition' && s.date === date).id;
  const deplie = ics.replace(/\r\n /g, '');
  assert.ok(deplie.includes(`UID:${idCourse}@app.exemple.test`));
  assert.ok(deplie.includes(`DTSTART:${date.replace(/-/g, '')}T130000Z`), '09:00 à Toronto en avril = 13:00 UTC');
  // Une séance déplacée garde son UID : l'événement est mis à jour, pas dupliqué.
  const s = plan.semaines[25].seances[0];
  const libre = [0, 1, 2, 3, 4, 5, 6].map((j) => ajouterJours(plan.semaines[25].debut, j)).find((d) => !plan.semaines[25].seances.some((x) => x.date === d));
  assert.equal((await c.post('/api/plan/deplacer', { seanceId: s.id, date: libre, versionAttendue: plan.version, cle: cle() })).statut, 200);
  const ics2 = (await c.get(chemin, { brut: true, sansCookie: true })).corps.replace(/\r\n /g, '');
  const bloc = ics2.split('BEGIN:VEVENT').find((b) => b.includes(`UID:${s.id}@`));
  assert.ok(bloc.includes(`DTSTART;VALUE=DATE:${libre.replace(/-/g, '')}`));
  assert.equal(ics2.split(`UID:${s.id}@`).length - 1, 1);
  assert.equal((await c.get('/api/plan/calendrier')).corps.dernierAcces > 0, true);
  // Révocation : le lien cesse de fonctionner.
  await c.del('/api/plan/calendrier');
  assert.equal((await c.get(chemin, { brut: true, sansCookie: true })).statut, 404);
  // Le téléchargement direct reste possible pour le compte connecté.
  const dl = await c.get('/api/plan/calendrier.ics', { brut: true });
  assert.equal(dl.statut, 200);
  assert.ok(dl.corps.includes('BEGIN:VEVENT'));
});

test('fuseaux : heure locale vers UTC, y compris au changement d’heure', () => {
  assert.equal(new Date(versUtc('2027-01-15', '09:00', 'America/Toronto')).toISOString(), '2027-01-15T14:00:00.000Z');
  assert.equal(new Date(versUtc('2027-07-15', '09:00', 'America/Toronto')).toISOString(), '2027-07-15T13:00:00.000Z');
  assert.equal(new Date(versUtc('2027-03-14', '09:00', 'America/Toronto')).toISOString(), '2027-03-14T13:00:00.000Z');
  assert.equal(new Date(versUtc('2027-04-04', '08:30', 'Europe/Paris')).toISOString(), '2027-04-04T06:30:00.000Z');
  const p = genererPlan(q5k, 'x');
  const ics = calendrierIcs(p, { maintenant: Date.parse('2026-12-01T00:00:00Z'), depuis: '2026-12-01' });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, toutesSeances(p).filter((s) => !s.dateAConfirmer).length);
  assert.ok(!ics.includes('\n\n'));
  assert.equal(jourSemaine('2027-03-14'), 6);
});
