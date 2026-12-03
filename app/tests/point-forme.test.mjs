// Lot 11 : point de forme avant la séance (auto-déclaration, suggestion par règles, consentement).
// Comptes et plans fictifs (domaine exemple.test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { suggestionForme, reponsesValides, scoreForme, resumeFormes, phraseFormes, seanceExigeante } from '../shared/point-forme.mjs';

let app, base, dossier;
let maintenant = Date.parse('2026-12-01T15:00:00Z');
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
  patch(c, b) { return this.req('PATCH', c, b ?? {}); }
  del(c) { return this.req('DELETE', c); }
}
async function compte(nom, courriel) {
  const c = new Client();
  const r = await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return c;
}
const q10k = { objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 55 * 60 };
const frais = { sommeil: 'bien', energie: 'bonne', jambes: 'fraiches', douleur: 'aucune' };
const midiLe = (iso) => Date.parse(`${iso}T15:00:00Z`); // 10 h à Montréal

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-point-forme-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'alex@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Alex' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

test('règles : feu vert, prudence, version courte, repos, douleur, séance douce, effort suspendu', () => {
  const facile = { type: 'facile' }, intervalles = { type: 'intervalles' }, longue = { type: 'longue' }, mobilite = { type: 'mobilite' };
  assert.equal(reponsesValides({ ...frais, sommeil: 'excellent' }), null);
  assert.equal(reponsesValides({ sommeil: 'bien' }), null);
  assert.equal(suggestionForme({ sommeil: 'bien' }, facile), null);
  assert.equal(scoreForme(frais), 0);
  assert.equal(seanceExigeante(intervalles), true);
  assert.equal(seanceExigeante(longue), true);
  assert.equal(seanceExigeante(facile), false);

  let s = suggestionForme(frais, intervalles);
  assert.equal(s.action, 'prevue'); assert.equal(s.niveau, 'vert'); assert.deepEqual(s.raisons, []);
  // Deux points : séance gardée, avec prudence.
  s = suggestionForme({ ...frais, sommeil: 'mal' }, intervalles);
  assert.equal(s.action, 'prevue'); assert.equal(s.niveau, 'orange'); assert.deepEqual(s.raisons, ['nuit courte ou agitée']);
  // Trois points : version courte pour une séance exigeante, séance facile gardée.
  const trois = { ...frais, sommeil: 'mal', energie: 'moyenne' };
  assert.equal(suggestionForme(trois, intervalles).action, 'raccourcir');
  assert.equal(suggestionForme(trois, longue).action, 'raccourcir');
  assert.equal(suggestionForme(trois, facile).action, 'prevue');
  // Quatre points : version courte même pour une séance facile.
  assert.equal(suggestionForme({ ...trois, jambes: 'raides' }, facile).action, 'raccourcir');
  // Cinq points et plus : repos.
  const cinq = { sommeil: 'mal', energie: 'basse', jambes: 'raides', douleur: 'aucune' };
  s = suggestionForme(cinq, facile);
  assert.equal(s.action, 'repos'); assert.equal(s.niveau, 'rouge');
  assert.deepEqual(s.raisons, ['nuit courte ou agitée', 'énergie basse', 'jambes un peu lourdes']);
  // Gêne légère : séance exigeante raccourcie, séance facile gardée avec consigne d'arrêt.
  assert.equal(suggestionForme({ ...frais, douleur: 'gene' }, intervalles).action, 'raccourcir');
  s = suggestionForme({ ...frais, douleur: 'gene' }, facile);
  assert.equal(s.action, 'prevue'); assert.match(s.texte, /Arrête si la gêne augmente/);
  // Douleur qui change la foulée : pas de course, orientation vers un professionnel, jamais de diagnostic.
  s = suggestionForme({ ...frais, douleur: 'douleur' }, facile);
  assert.equal(s.action, 'douleur'); assert.match(s.texte, /Info-Santé 811/); assert.match(s.texte, /aucun diagnostic/);
  // Séance douce : gardée malgré la fatigue (sauf douleur).
  assert.equal(suggestionForme(cinq, mobilite).action, 'prevue');
  assert.equal(suggestionForme({ ...frais, douleur: 'douleur' }, mobilite).action, 'douleur');
  // Recommandations d'effort suspendues : repos, quelles que soient les réponses.
  assert.equal(suggestionForme(frais, intervalles, { effortSuspendu: true }).action, 'repos');

  const res = resumeFormes([
    { jour: '2026-12-03', sommeil: 'mal', energie: 'basse', jambes: 'lourdes', douleur: 'aucune', action: 'repos', choix: 'repos' },
    { jour: '2026-12-02', sommeil: 'bien', energie: 'bonne', jambes: 'fraiches', douleur: 'gene', action: 'raccourcir', choix: 'prevue' },
    { jour: '2026-11-01', sommeil: 'mal', energie: 'bonne', jambes: 'fraiches', douleur: 'aucune', action: 'prevue', choix: null },
  ], { depuis: '2026-11-20' });
  assert.deepEqual(res, { n: 2, nuits: 1, energieBasse: 1, jambesLourdes: 1, genes: 1, douleurs: 0, allege: 2, suivies: 1 });
  assert.equal(phraseFormes(res), '2 points de forme : 1 nuit courte ou agitée, énergie basse 1 fois, jambes lourdes 1 fois, gêne légère 1 fois. Séance allégée suggérée 2 fois.');
  assert.equal(phraseFormes(resumeFormes([])), 'Aucun point de forme sur cette période.');
});

test('API : suggestion sans rien garder sans consentement, enregistrement avec, douleur, partage coach séparé', async () => {
  const a = await compte('Léa Test', 'lea@exemple.test');
  await a.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const plan = (await a.post('/api/plan', { questionnaire: q10k, cle: `cle-${crypto.randomUUID()}` })).corps.plan;
  const alex = await compte('Alex (test)', 'alex@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');
  const curieux = await compte('Curieux (test)', 'curieux@exemple.test');
  const idA = (await a.get('/api/moi')).corps.id;
  const seances = toutesSeances(plan).filter((s) => s.type !== 'competition' && s.date >= '2026-12-01');
  const s1 = seances[0], s2 = seances.find((s) => s.date > s1.date);
  maintenant = midiLe(s1.date);

  // Refus : réponses incomplètes, séance inconnue, séance d'un autre jour, membre sans plan.
  assert.equal((await a.post('/api/plan/point-forme', { seanceId: s1.id, reponses: { sommeil: 'bien' } })).statut, 400);
  assert.equal((await a.post('/api/plan/point-forme', { seanceId: 'inconnue', reponses: frais })).statut, 404);
  const autreJour = await a.post('/api/plan/point-forme', { seanceId: s2.id, reponses: frais });
  assert.equal(autreJour.statut, 400); assert.equal(autreJour.corps.erreur, 'date_invalide');
  assert.equal((await curieux.post('/api/plan/point-forme', { seanceId: s1.id, reponses: frais })).statut, 404);

  // Sans journal des ressentis : la suggestion est donnée, rien n'est enregistré.
  const sans = await a.post('/api/plan/point-forme', { seanceId: s1.id, reponses: { ...frais, sommeil: 'mal', energie: 'basse', jambes: 'lourdes' } });
  assert.equal(sans.statut, 200, JSON.stringify(sans.corps));
  assert.equal(sans.corps.enregistre, false);
  assert.equal(sans.corps.point, null);
  assert.equal(sans.corps.suggestion.action, 'repos');
  let liste = (await a.get('/api/plan/points-forme')).corps;
  assert.equal(liste.consentement, false); assert.equal(liste.points.length, 0);

  // Avec le journal : enregistré, puis mis à jour (une seule ligne par séance), choix noté.
  await a.put('/api/profil', { profil: { consentementSante: true } });
  const c1 = await a.post('/api/plan/point-forme', { seanceId: s1.id, reponses: { ...frais, sommeil: 'mal', energie: 'moyenne' } });
  assert.equal(c1.statut, 201, JSON.stringify(c1.corps));
  assert.equal(c1.corps.enregistre, true);
  const idP = c1.corps.point.id;
  assert.equal((await a.patch(`/api/plan/points-forme/${idP}`, { choix: 'raccourcir' })).corps.point.choix, 'raccourcir');
  assert.equal((await a.patch(`/api/plan/points-forme/${idP}`, { choix: 'autre' })).statut, 400);
  assert.equal((await curieux.patch(`/api/plan/points-forme/${idP}`, { choix: 'repos' })).statut, 404, 'un autre membre ne touche à rien');
  const c2 = await a.post('/api/plan/point-forme', { seanceId: s1.id, reponses: frais });
  assert.equal(c2.statut, 200);
  assert.equal(c2.corps.point.id, idP);
  assert.equal(c2.corps.point.choix, null, 'nouvelles réponses : choix à refaire');
  assert.equal(c2.corps.point.action, 'prevue');
  liste = (await a.get('/api/plan/points-forme')).corps;
  assert.equal(liste.points.length, 1);
  assert.equal((await curieux.get('/api/plan/points-forme')).corps.points.length, 0);

  // Coach : suivi partagé, mais points de forme montrés seulement avec le choix séparé.
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'lea@exemple.test', coach: 'alex@exemple.test', formule: 'formule1' })).statut, 200);
  await a.put('/api/profil', { profil: { suiviCoach: true } });
  let suivi = (await alex.get(`/api/coach/athletes/${idA}/suivi`)).corps;
  assert.equal(suivi.formes, null, 'pas de choix séparé : rien');
  await a.put('/api/profil', { profil: { formeCoach: true } });
  suivi = (await alex.get(`/api/coach/athletes/${idA}/suivi`)).corps;
  assert.equal(suivi.formes.length, 1);
  assert.equal(suivi.formes[0].sommeil, 'bien');
  assert.equal(suivi.formes[0].creeLe, undefined);
  assert.equal((await a.get('/api/plan/points-forme')).corps.partageCoach, true);
  // Journal désactivé : le coach ne voit plus rien, l'athlète relit toujours ses données.
  await a.put('/api/profil', { profil: { consentementSante: false } });
  assert.equal((await alex.get(`/api/coach/athletes/${idA}/suivi`)).corps.formes, null);
  assert.equal((await a.get('/api/plan/points-forme')).corps.points.length, 1);
  const sansGarde = await a.post('/api/plan/point-forme', { seanceId: s1.id, reponses: { ...frais, jambes: 'lourdes' } });
  assert.equal(sansGarde.corps.enregistre, false);
  assert.equal((await a.get('/api/plan/points-forme')).corps.points[0].jambes, 'fraiches', 'rien de nouveau gardé sans consentement');
  await a.put('/api/profil', { profil: { consentementSante: true } });

  // Douleur qui change la foulée : recommandations d'effort suspendues, comme au bilan de course.
  maintenant = midiLe(s2.date);
  const d = await a.post('/api/plan/point-forme', { seanceId: s2.id, reponses: { ...frais, douleur: 'douleur' } });
  assert.equal(d.corps.suggestion.action, 'douleur');
  assert.equal(d.corps.effortSuspendu, true);
  const moi = (await a.get('/api/moi')).corps;
  assert.match(moi.profil.effortSuspendu.raison, /point de forme/);
  // Ensuite, même sans douleur : repos tant que l'athlète n'a pas repris.
  assert.equal((await a.post('/api/plan/point-forme', { seanceId: s2.id, reponses: frais })).corps.suggestion.action, 'repos');
  await a.put('/api/profil', { profil: { effortSuspendu: false } });
  assert.equal((await a.post('/api/plan/point-forme', { seanceId: s2.id, reponses: frais })).corps.suggestion.action, 'prevue');

  // Export et suppression.
  const exp = (await a.get('/api/mes-donnees')).corps;
  assert.equal(exp.pointsForme.length, 2);
  assert.ok(exp.pointsForme.every((p) => p.sommeil && p.action && p.jour));
  assert.equal((await curieux.del(`/api/plan/points-forme/${idP}`)).statut, 404);
  assert.equal((await a.del(`/api/plan/points-forme/${idP}`)).statut, 200);
  assert.equal((await a.del(`/api/plan/points-forme/${idP}`)).statut, 404);
  assert.equal((await a.get('/api/plan/points-forme')).corps.points.length, 1);
});
