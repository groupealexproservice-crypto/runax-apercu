// Lot 12 : points d'attention du coach, calculés seulement à partir de ce que l'athlète partage.
// Comptes, plans et sorties fictifs (domaine exemple.test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { pointsAttention, rangAttention, SEUILS_ATTENTION } from '../shared/attention-coach.mjs';

let app, base, dossier;
let maintenant = Date.parse('2026-11-10T15:00:00Z');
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
}
async function compte(nom, courriel) {
  const c = new Client();
  const r = await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  await c.put('/api/profil', { profil: { fuseau: 'America/Toronto' } });
  return c;
}
const questionnaire = (debut) => ({ objectif: '10k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [1, 3, 5], jourLong: 5, debut, duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 55 * 60 });

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-attention-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'alex@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Alex' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

test('règles : séances manquées, plus dur que visé, charge, sans sortie, points de forme, ordre', () => {
  const auj = '2026-12-01';
  const r = (date, statut, ecart = null) => ({ date, statut, realise: statut === 'realisee' ? { ecart } : null });
  assert.deepEqual(pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-28', 'realisee', 'conforme')], derniereSortie: '2026-11-28' }), []);

  let p = pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-28', 'manquee'), r('2026-11-26', 'manquee'), r('2026-11-24', 'realisee')], derniereSortie: '2026-11-24' });
  assert.deepEqual(p.map((x) => x.code), ['manquees']);
  assert.equal(p[0].texte, '2 séances manquées sur 14 jours, dont les deux dernières.');
  // Manquées il y a plus de 14 jours : rien.
  assert.deepEqual(pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-10', 'manquee'), r('2026-11-08', 'manquee')], derniereSortie: '2026-11-25' }), []);

  p = pointsAttention({ aujourdhui: auj, recentes: [], signaux: { notees: 3, plusDur: 2, tropDur: true, chargeForte: true, ratio: 1.62 }, derniereSortie: '2026-11-30' });
  assert.deepEqual(p.map((x) => x.code), ['plus-dur', 'charge']);
  assert.match(p[0].texte, /2 sur 3 notées/);
  assert.match(p[1].texte, /\+62 %/);

  // Sans sortie depuis 10 jours alors que des séances étaient prévues ; ou depuis le début du plan.
  p = pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-28', 'realisee')], derniereSortie: '2026-11-21' });
  assert.deepEqual(p.map((x) => [x.code, x.niveau]), [['sans-sortie', 'info']]);
  assert.equal(p[0].texte, `Aucune sortie enregistrée depuis ${SEUILS_ATTENTION.sansSortieJours} jours.`);
  assert.deepEqual(pointsAttention({ aujourdhui: auj, recentes: [], derniereSortie: '2026-11-01' }), [], 'rien de prévu depuis : pas de point');
  assert.equal(pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-28', 'realisee')], derniereSortie: null, debutPlan: '2026-11-20' })[0].texte, 'Aucune sortie enregistrée depuis le début du plan.');

  // Points de forme partagés : douleur en premier, séances allégées en information.
  const formes = [
    { jour: '2026-11-30', douleur: 'douleur', action: 'douleur' },
    { jour: '2026-11-29', douleur: 'aucune', action: 'raccourcir' },
    { jour: '2026-11-27', douleur: 'aucune', action: 'repos' },
    { jour: '2026-11-10', douleur: 'douleur', action: 'douleur' },
  ];
  p = pointsAttention({ aujourdhui: auj, recentes: [r('2026-11-28', 'manquee'), r('2026-11-26', 'manquee')], formes, derniereSortie: '2026-11-25' });
  assert.deepEqual(p.map((x) => x.code), ['douleur', 'manquees', 'forme']);
  assert.match(p[0].texte, /2026-11-30/);
  assert.equal(p[2].texte, '2 points de forme sur 7 jours avec séance allégée suggérée.');
  assert.equal(rangAttention(p), 21);
  assert.equal(rangAttention(null), 0);
});

test('API : rien sans suivi partagé, points calculés avec, points de forme seulement avec le choix séparé, tri', async () => {
  const a = await compte('Inès Test', 'ines@exemple.test');
  const b = await compte('Bruno Test', 'bruno@exemple.test');
  const alex = await compte('Alex (test)', 'alex@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');
  const plan = (await a.post('/api/plan', { questionnaire: questionnaire('2026-11-10'), cle: `cle-${crypto.randomUUID()}` })).corps.plan;
  assert.equal((await b.post('/api/plan', { questionnaire: questionnaire('2026-11-10'), cle: `cle-${crypto.randomUUID()}` })).statut, 201);
  for (const courriel of ['bruno@exemple.test', 'ines@exemple.test']) {
    assert.equal((await equipe.post('/api/admin/dossiers', { athlete: courriel, coach: 'alex@exemple.test', formule: 'formule1' })).statut, 200);
  }

  // Trois semaines plus tard : deux séances faciles notées 9/10 (visé 3 à 4), les deux dernières manquées.
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const passees = toutesSeances(plan).filter((s) => s.date >= '2026-11-16' && s.date < '2026-12-01' && s.type !== 'competition');
  const faciles = passees.filter((s) => s.type === 'facile');
  assert.ok(faciles.length >= 2 && passees.length >= 4, 'plan d’essai assez fourni');
  const derniere2 = passees.slice(-2).map((s) => s.id);
  for (const s of faciles.filter((x) => !derniere2.includes(x.id)).slice(0, 2)) {
    const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ secondes: 1800, vitesse: 2.8, debut: Date.parse(`${s.date}T12:00:00Z`) });
    const r = await a.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie facile (essai)', jour: s.date, seanceId: s.id, effort: 9 });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
  }

  // Suivi non partagé : aucun point calculé.
  let dossiers = (await alex.get('/api/coach/dossiers')).corps;
  assert.ok(dossiers.every((d) => d.attention === null && d.suiviPartage === false));

  // Inès partage son suivi : séances plus dures que visé et séances manquées ; elle passe en tête.
  await a.put('/api/profil', { profil: { suiviCoach: true } });
  dossiers = (await alex.get('/api/coach/dossiers')).corps;
  assert.equal(dossiers[0].athlete.nom, 'Inès Test');
  const codes = dossiers[0].attention.map((x) => x.code);
  assert.ok(codes.includes('plus-dur'), JSON.stringify(dossiers[0].attention));
  assert.ok(codes.includes('manquees'), JSON.stringify(dossiers[0].attention));
  assert.equal(dossiers[1].attention, null, 'Bruno ne partage rien');

  // Point de forme avec douleur aujourd'hui : visible du coach seulement avec le choix séparé.
  const auj = toutesSeances(plan).find((s) => s.date === '2026-12-01' && s.type !== 'competition');
  await a.put('/api/profil', { profil: { consentementSante: true } });
  assert.equal((await a.post('/api/plan/point-forme', { seanceId: auj.id, reponses: { sommeil: 'bien', energie: 'bonne', jambes: 'fraiches', douleur: 'douleur' } })).statut, 201);
  dossiers = (await alex.get('/api/coach/dossiers')).corps;
  assert.ok(!dossiers[0].attention.some((x) => x.code === 'douleur'), 'pas de choix séparé : pas de point de forme');
  assert.equal(dossiers[0].formePartagee, false);
  await a.put('/api/profil', { profil: { formeCoach: true } });
  dossiers = (await alex.get('/api/coach/dossiers')).corps;
  assert.equal(dossiers[0].formePartagee, true);
  assert.equal(dossiers[0].attention[0].code, 'douleur');
  // Même calcul sur la fiche de l'athlète.
  const idA = (await a.get('/api/moi')).corps.id;
  assert.deepEqual((await alex.get(`/api/coach/athletes/${idA}/suivi`)).corps.attention, dossiers[0].attention);

  // Partage arrêté : plus rien.
  await a.put('/api/profil', { profil: { suiviCoach: false } });
  dossiers = (await alex.get('/api/coach/dossiers')).corps;
  assert.ok(dossiers.every((d) => d.attention === null));
});
