// Lot 10 : notes du coach par séance (consigne avant, retour après), sur le vrai serveur.
// Comptes et plans fictifs (domaine exemple.test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { genrePermis, texteNote, notesParSeance, LONGUEUR_NOTE } from '../shared/notes-coach.mjs';
import { deNom } from '../shared/format.mjs';

let app, base, dossier;
let maintenant = Date.parse('2026-12-01T15:00:00Z'); // mardi 1er décembre, 10 h à Montréal
const silencieux = { log: () => {}, error: () => {} };

class Client {
  constructor() { this.cookie = ''; }
  async req(methode, chemin, corps) {
    const h = { 'X-Runax': '1' };
    if (this.cookie) h.Cookie = this.cookie;
    let body;
    if (corps !== undefined) { body = JSON.stringify(corps); h['Content-Type'] = 'application/json'; }
    const r = await fetch(base + chemin, { method: methode, headers: h, body });
    const sc = r.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  }
  get(c) { return this.req('GET', c); }
  post(c, b) { return this.req('POST', c, b ?? {}); }
  put(c, b) { return this.req('PUT', c, b ?? {}); }
  del(c) { return this.req('DELETE', c); }
}
async function compte(nom, courriel) {
  const c = new Client();
  const r = await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return c;
}
const cle = () => `cle-${crypto.randomUUID()}`;
const q10k = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 55 * 60 };

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-notes-coach-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'alex@exemple.test,autre.coach@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Alex' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

test('règles partagées : genre selon la date, texte nettoyé, index par séance', () => {
  assert.equal(genrePermis('consigne', '2026-12-02', '2026-12-01'), true);
  assert.equal(genrePermis('consigne', '2026-12-01', '2026-12-01'), true);
  assert.equal(genrePermis('consigne', '2026-11-30', '2026-12-01'), false);
  assert.equal(genrePermis('retour', '2026-11-30', '2026-12-01'), true);
  assert.equal(genrePermis('retour', '2026-12-02', '2026-12-01'), false);
  assert.equal(genrePermis('autre', '2026-12-01', '2026-12-01'), false);
  assert.equal(texteNote('  a\r\n\n\n\nb  '), 'a\n\nb');
  assert.equal(texteNote('x'.repeat(900)).length, LONGUEUR_NOTE);
  assert.equal(texteNote(null), '');
  const idx = notesParSeance([{ seanceId: 's1', genre: 'consigne' }, { seanceId: 's1', genre: 'retour' }]);
  assert.deepEqual(Object.keys(idx.s1).sort(), ['consigne', 'retour']);
  assert.equal(deNom('Alex'), 'd’Alex');
  assert.equal(deNom('Hélène'), 'd’Hélène');
  assert.equal(deNom('Camille'), 'de Camille');
});

test('consigne avant, retour après : seul le coach du dossier, retour seulement avec le suivi partagé', async () => {
  const a = await compte('Inès Test', 'ines@exemple.test');
  await a.req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const plan = (await a.post('/api/plan', { questionnaire: q10k, cle: cle() })).corps.plan;
  const alex = await compte('Alex (test)', 'alex@exemple.test');
  const autre = await compte('Autre coach (test)', 'autre.coach@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');
  const curieux = await compte('Curieux (test)', 'curieux@exemple.test');
  const idA = (await a.get('/api/moi')).corps.id;
  const seances = toutesSeances(plan).filter((s) => s.type !== 'competition');
  const s1 = seances.find((s) => s.date >= '2026-12-01'); // prochaine séance
  const s2 = seances.find((s) => s.date > s1.date);
  const url = (s, genre) => `/api/coach/athletes/${idA}/notes/${s.id}/${genre}`;

  // Avant l'activation du dossier : personne n'écrit.
  assert.equal((await alex.put(url(s1, 'consigne'), { texte: 'Pars doucement.' })).statut, 403);
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'ines@exemple.test', coach: 'alex@exemple.test', formule: 'formule1' })).statut, 200);

  // Consigne sur une séance à venir : créée, notifiée, lue par l'athlète.
  const c1 = await alex.put(url(s1, 'consigne'), { texte: '  Garde une allure où tu peux parler.  ' });
  assert.equal(c1.statut, 201, JSON.stringify(c1.corps));
  assert.equal(c1.corps.note.texte, 'Garde une allure où tu peux parler.');
  assert.equal(c1.corps.note.coach.nom, 'Alex (test)');
  const notifs = (await a.get('/api/notifications')).corps;
  assert.ok(notifs.some((n) => /consigne pour ta séance/.test(n.texte) && n.lien === `#/entrainement/seance/${s1.id}`), 'athlète prévenu');
  let mes = (await a.get('/api/plan/notes-coach')).corps.notes;
  assert.equal(mes.length, 1);
  assert.equal(mes[0].lu, false);

  // Refus : autre coach, membre, athlète lui-même, genre inconnu, séance inconnue, texte vide, retour sur séance future.
  assert.equal((await autre.put(url(s1, 'consigne'), { texte: 'x' })).statut, 403);
  assert.equal((await curieux.put(url(s1, 'consigne'), { texte: 'x' })).statut, 403);
  assert.equal((await a.put(url(s1, 'consigne'), { texte: 'x' })).statut, 403);
  assert.equal((await autre.get(`/api/coach/athletes/${idA}/notes`)).statut, 403);
  assert.equal((await alex.put(url(s1, 'avis'), { texte: 'x' })).statut, 400);
  assert.equal((await alex.put(`/api/coach/athletes/${idA}/notes/inconnue/consigne`, { texte: 'x' })).statut, 404);
  assert.equal((await alex.put(url(s2, 'consigne'), { texte: '   ' })).statut, 400);
  const futur = await alex.put(url(s2, 'retour'), { texte: 'Bravo.' });
  assert.equal(futur.statut, 400);
  assert.equal(futur.corps.erreur, 'date_invalide');

  // Même texte : rien ne change ; nouveau texte : non lu à nouveau ; lecture marquée par l'athlète seul.
  assert.equal((await alex.put(url(s1, 'consigne'), { texte: 'Garde une allure où tu peux parler.' })).corps.inchange, true);
  assert.equal((await curieux.post('/api/plan/notes-coach/lues', { ids: [mes[0].id] })).corps.lues, 0, 'un autre membre ne marque rien');
  assert.equal((await a.post('/api/plan/notes-coach/lues', { ids: [mes[0].id] })).corps.lues, 1);
  assert.equal((await a.get('/api/plan/notes-coach')).corps.notes[0].lu, true);
  const modif = await alex.put(url(s1, 'consigne'), { texte: 'Garde une allure où tu peux parler. 30 min maximum.' });
  assert.equal(modif.statut, 200);
  mes = (await a.get('/api/plan/notes-coach')).corps.notes;
  assert.equal(mes[0].lu, false, 'note modifiée : à relire');
  assert.match(mes[0].texte, /30 min maximum/);

  // Trois jours plus tard : la séance est passée. Plus de consigne ; retour seulement si le suivi est partagé.
  maintenant += 3 * 86400e3;
  assert.equal((await alex.put(url(s1, 'consigne'), { texte: 'Trop tard.' })).corps.erreur, 'date_invalide');
  const sansPartage = await alex.put(url(s1, 'retour'), { texte: 'Belle séance.' });
  assert.equal(sansPartage.statut, 403);
  assert.equal(sansPartage.corps.erreur, 'suivi_non_partage');
  await a.req('PUT', '/api/profil', { profil: { suiviCoach: true } });
  const r1 = await alex.put(url(s1, 'retour'), { texte: 'Belle régularité. On garde la même allure samedi.' });
  assert.equal(r1.statut, 201, JSON.stringify(r1.corps));
  const coachVoit = (await alex.get(`/api/coach/athletes/${idA}/notes`)).corps.notes;
  assert.deepEqual(coachVoit.map((n) => n.genre).sort(), ['consigne', 'retour']);
  assert.equal((await autre.del(url(s1, 'retour'))).statut, 403, 'un autre coach ne retire rien');

  // Export des données de l'athlète.
  const exp = (await a.get('/api/mes-donnees')).corps;
  assert.equal(exp.notesCoach.length, 2);
  assert.ok(exp.notesCoach.every((n) => n.coach === 'Alex (test)' && n.texte && n.coachId === undefined));

  // Retrait par le coach.
  assert.equal((await alex.del(url(s1, 'consigne'))).statut, 200);
  assert.equal((await alex.del(url(s1, 'consigne'))).statut, 404);
  assert.deepEqual((await a.get('/api/plan/notes-coach')).corps.notes.map((n) => n.genre), ['retour']);

  // Fin du suivi : le coach n'écrit plus, l'athlète garde ses notes.
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'ines@exemple.test', statut: 'termine' })).statut, 200);
  assert.equal((await alex.put(url(s2, 'consigne'), { texte: 'Encore une.' })).statut, 403);
  assert.equal((await a.get('/api/plan/notes-coach')).corps.notes.length, 1);
  // Les notes d'un athlète ne sont jamais lisibles par un autre membre.
  assert.equal((await curieux.get('/api/plan/notes-coach')).corps.notes.length, 0);
});
