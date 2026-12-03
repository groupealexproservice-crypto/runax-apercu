// Lot 13 : modèles de notes du coach (privés, réutilisables, jamais envoyés seuls).
// Comptes et plans fictifs (domaine exemple.test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { titreModele, validerModele, modelesPour, MAX_MODELES } from '../shared/modeles-coach.mjs';

let app, base, dossier;
const maintenant = Date.parse('2026-12-01T15:00:00Z');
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

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-modeles-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'alex@exemple.test,autre.coach@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Alex' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

test('règles : titre tiré du texte, validation, tri par usage', () => {
  assert.equal(titreModele('  Footing  du lendemain ', 'x'), 'Footing du lendemain');
  assert.equal(titreModele('', 'Reste en aisance respiratoire.'), 'Reste en aisance respiratoire.');
  assert.equal(titreModele('', 'Reste en aisance respiratoire : tu dois pouvoir parler en phrases complètes.'), 'Reste en aisance respiratoire : tu dois…');
  assert.deepEqual(validerModele({ genre: 'avis', texte: '' }).erreurs, { genre: 'Consigne, retour ou les deux.', texte: 'Texte vide.' });
  assert.equal(validerModele({ genre: 'tous', texte: ' a ' }).modele.texte, 'a');
  const l = modelesPour([{ genre: 'retour', titre: 'B', utilisations: 1 }, { genre: 'tous', titre: 'A', utilisations: 1 }, { genre: 'consigne', titre: 'C', utilisations: 5 }], 'consigne');
  assert.deepEqual(l.map((m) => m.titre), ['C', 'A']);
});

test('API : modèles privés au coach, utilisation comptée à l’enregistrement d’une note, export', async () => {
  const alex = await compte('Alex (test)', 'alex@exemple.test');
  const autre = await compte('Autre coach (test)', 'autre.coach@exemple.test');
  const membre = await compte('Membre (test)', 'membre@exemple.test');
  const a = await compte('Inès Test', 'ines@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');

  // Membre : pas de modèles.
  assert.equal((await membre.get('/api/coach/modeles')).statut, 403);
  assert.equal((await membre.post('/api/coach/modeles', { genre: 'consigne', texte: 'x' })).statut, 403);

  const m1 = await alex.post('/api/coach/modeles', { genre: 'consigne', titre: 'Footing en aisance', texte: 'Reste en aisance respiratoire : tu dois pouvoir parler.' });
  assert.equal(m1.statut, 201, JSON.stringify(m1.corps));
  assert.equal(m1.corps.modele.utilisations, 0);
  const m2 = await alex.post('/api/coach/modeles', { genre: 'tous', texte: 'Bravo pour la régularité.' });
  assert.equal(m2.corps.modele.titre, 'Bravo pour la régularité.');
  // Même texte : pas de doublon.
  const double = await alex.post('/api/coach/modeles', { genre: 'retour', texte: 'Bravo pour la régularité.' });
  assert.equal(double.corps.inchange, true);
  assert.equal(double.corps.modele.id, m2.corps.modele.id);
  assert.equal((await alex.post('/api/coach/modeles', { genre: 'consigne', texte: '   ' })).statut, 400);

  // Privés : un autre coach ne voit, ne modifie ni ne retire rien.
  assert.equal((await autre.get('/api/coach/modeles')).corps.modeles.length, 0);
  assert.equal((await autre.put(`/api/coach/modeles/${m1.corps.modele.id}`, { genre: 'consigne', texte: 'pirate' })).statut, 404);
  assert.equal((await autre.del(`/api/coach/modeles/${m1.corps.modele.id}`)).statut, 404);

  // Modification par son auteur.
  const mod = await alex.put(`/api/coach/modeles/${m1.corps.modele.id}`, { genre: 'consigne', titre: 'Footing en aisance', texte: 'Reste en aisance respiratoire : tu dois pouvoir parler. Coupe à 30 min si les jambes sont lourdes.' });
  assert.equal(mod.statut, 200);
  assert.match(mod.corps.modele.texte, /Coupe à 30 min/);

  // Note écrite à partir du modèle : utilisation comptée ; un modèle d'un autre coach n'est pas compté.
  await a.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const plan = (await a.post('/api/plan', { questionnaire: { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 55 * 60 }, cle: `cle-${crypto.randomUUID()}` })).corps.plan;
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'ines@exemple.test', coach: 'alex@exemple.test', formule: 'formule1' })).statut, 200);
  const idA = (await a.get('/api/moi')).corps.id;
  const [s1, s2] = toutesSeances(plan).filter((s) => s.date >= '2026-12-01' && s.type !== 'competition');
  const note = await alex.put(`/api/coach/athletes/${idA}/notes/${s1.id}/consigne`, { texte: `${mod.corps.modele.texte} Samedi, on vise la régularité.`, modeleId: m1.corps.modele.id });
  assert.equal(note.statut, 201);
  await alex.put(`/api/coach/athletes/${idA}/notes/${s2.id}/consigne`, { texte: mod.corps.modele.texte, modeleId: m1.corps.modele.id });
  const m3 = await autre.post('/api/coach/modeles', { genre: 'consigne', texte: 'Modèle de l’autre coach.' });
  await alex.put(`/api/coach/athletes/${idA}/notes/${s2.id}/consigne`, { texte: 'Autre texte.', modeleId: m3.corps.modele.id });
  const liste = (await alex.get('/api/coach/modeles')).corps.modeles;
  assert.deepEqual(liste.map((m) => [m.titre, m.utilisations]), [['Footing en aisance', 2], ['Bravo pour la régularité.', 0]]);
  assert.equal((await autre.get('/api/coach/modeles')).corps.modeles[0].utilisations, 0);
  // L'athlète ne reçoit que les notes enregistrées, jamais les modèles.
  const notes = (await a.get('/api/plan/notes-coach')).corps.notes;
  assert.equal(notes.length, 2);
  assert.ok(notes.every((n) => n.modeleId === undefined));

  // Export du coach, retrait, limite.
  assert.equal((await alex.get('/api/mes-donnees')).corps.modelesCoach.length, 2);
  assert.equal((await alex.del(`/api/coach/modeles/${m2.corps.modele.id}`)).statut, 200);
  assert.equal((await alex.del(`/api/coach/modeles/${m2.corps.modele.id}`)).statut, 404);
  for (let i = 0; i < MAX_MODELES - 1; i++) assert.equal((await alex.post('/api/coach/modeles', { genre: 'retour', texte: `Modèle d’essai ${i}` })).statut, 201);
  const trop = await alex.post('/api/coach/modeles', { genre: 'retour', texte: 'Un de trop' });
  assert.equal(trop.statut, 400);
  assert.equal(trop.corps.erreur, 'limite_atteinte');
});
