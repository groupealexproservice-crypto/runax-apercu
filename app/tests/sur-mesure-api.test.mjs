// Plan sur mesure sur le vrai serveur : changement de jour d'entraînement, repères d'allure mis à jour
// depuis une sortie mesurée, partage du suivi avec le coach seulement si l'athlète le choisit.
// Comptes et sorties fictifs (domaine exemple.test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { toutesSeances, jourSemaine } from '../shared/plan.mjs';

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
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-sur-mesure-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'alex@exemple.test,autre.coach@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Alex' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

async function athleteAvecPlan(nom, courriel) {
  const a = await compte(nom, courriel);
  await a.req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const r = await a.post('/api/plan', { questionnaire: q10k, cle: cle() });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return { a, plan: r.corps.plan };
}
/** Sortie rapide enregistrée hier : environ 5,5 km à 15,1 km/h (le 5 km dépasse les repères du plan). */
async function sortieRapide(a) {
  const { candidats, dernierBonT, dernierFix, ...trace } = courseFictive({ secondes: 1320, vitesse: 4.2, debut: maintenant - 86400e3 });
  const r = await a.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie rapide (essai)', effort: 8 });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return r.corps.activite;
}

test('changer un jour d’entraînement : aperçu, confirmation unique, refus', async () => {
  const { a, plan } = await athleteAvecPlan('Léa Test', 'lea@exemple.test');
  const ap = await a.post('/api/plan/jours/apercu', { de: 1, vers: 2 });
  assert.equal(ap.statut, 200, JSON.stringify(ap.corps));
  assert.ok(ap.corps.changements.length > 30);
  assert.match(ap.corps.motif, /mardi remplacé par mercredi/);
  const k = cle();
  const ok = await a.post('/api/plan/jours', { de: 1, vers: 2, versionAttendue: ap.corps.version, cle: k });
  assert.equal(ok.statut, 200, JSON.stringify(ok.corps));
  assert.equal(ok.corps.plan.version, 2);
  assert.deepEqual(ok.corps.plan.questionnaire.jours, [2, 3, 6]);
  assert.equal(toutesSeances(ok.corps.plan).length, toutesSeances(plan).length, 'aucune séance ajoutée ni retirée');
  assert.ok(toutesSeances(ok.corps.plan).filter((s) => s.date > '2026-12-01').every((s) => jourSemaine(s.date) !== 1));
  const encore = await a.post('/api/plan/jours', { de: 1, vers: 2, versionAttendue: ap.corps.version, cle: k });
  assert.equal(encore.corps.rejoue, true, 'double envoi : un seul changement');
  assert.equal((await a.get('/api/plan')).corps.plan.version, 2);
  const faux = await a.post('/api/plan/jours/apercu', { de: 4, vers: 5 });
  assert.equal(faux.statut, 400);
  assert.equal(faux.corps.erreur, 'jours_invalides');
  const perime = await a.post('/api/plan/jours', { de: 3, vers: 4, versionAttendue: 1, cle: cle() });
  assert.equal(perime.statut, 409, 'aperçu périmé refusé');
  const hist = (await a.get('/api/plan/historique')).corps;
  assert.ok(JSON.stringify(hist).includes('Jours d’entraînement changés'));
});

test('repères d’allure mis à jour depuis une sortie mesurée (estimation non validée)', async () => {
  const { a, plan } = await athleteAvecPlan('Malik Test', 'malik@exemple.test');
  const act = await sortieRapide(a);
  const ap = await a.post('/api/plan/allures/apercu', { activiteId: act.id });
  assert.equal(ap.statut, 200, JSON.stringify(ap.corps));
  assert.equal(ap.corps.performance.distanceM, 5000);
  assert.ok(ap.corps.forme.indice > plan.forme.indice + 1);
  assert.equal(ap.corps.soumis, false);
  assert.match(ap.corps.motif, /non validée par un coach/);
  const ok = await a.post('/api/plan/allures', { activiteId: act.id, versionAttendue: ap.corps.version, cle: cle() });
  assert.equal(ok.statut, 200, JSON.stringify(ok.corps));
  assert.equal(ok.corps.plan.forme.indice, ap.corps.forme.indice);
  assert.equal(ok.corps.plan.reperes.observee.source, 'gps');
  // Déjà prise en compte : plus proposée ; sortie inconnue ou d'un autre membre : refusée.
  assert.equal((await a.post('/api/plan/allures/apercu', { activiteId: act.id })).corps.erreur, 'performance_non_retenue');
  const b = await compte('Autre Test', 'autre@exemple.test');
  await b.post('/api/plan', { questionnaire: q10k, cle: cle() });
  assert.equal((await b.post('/api/plan/allures/apercu', { activiteId: act.id })).statut, 400, 'la sortie d’un autre membre ne compte pas');
});

test('coaching : repères soumis à Alex ; suivi visible seulement si l’athlète le partage', async () => {
  const { a } = await athleteAvecPlan('Inès Test', 'ines@exemple.test');
  const alex = await compte('Alex (test)', 'alex@exemple.test');
  const autre = await compte('Autre coach (test)', 'autre.coach@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');
  const idA = (await a.get('/api/moi')).corps.id;
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'ines@exemple.test', coach: 'alex@exemple.test', formule: 'formule1' })).statut, 200);

  const act = await sortieRapide(a);
  const ap = await a.post('/api/plan/allures/apercu', { activiteId: act.id });
  assert.equal(ap.corps.soumis, true);
  const dem = await a.post('/api/plan/allures', { activiteId: act.id, versionAttendue: ap.corps.version, cle: cle() });
  assert.equal(dem.statut, 202, JSON.stringify(dem.corps));
  assert.equal(dem.corps.enAttente, true);
  const dossiers = (await alex.get('/api/coach/dossiers')).corps;
  const d = dossiers.find((x) => x.athlete.id === idA);
  assert.ok(d.demandes.some((x) => x.type === 'allures'), 'demande visible par Alex');
  assert.equal(d.suiviPartage, false);

  const refus = await alex.get(`/api/coach/athletes/${idA}/suivi`);
  assert.equal(refus.statut, 403);
  assert.equal(refus.corps.erreur, 'suivi_non_partage');
  await a.req('PUT', '/api/profil', { profil: { suiviCoach: true } });
  const vu = await alex.get(`/api/coach/athletes/${idA}/suivi`);
  assert.equal(vu.statut, 200, JSON.stringify(vu.corps));
  assert.ok(vu.corps.suivi.assiduite && Array.isArray(vu.corps.recentes));
  assert.ok(vu.corps.suivi.performance, 'la performance récente apparaît aussi pour Alex');
  assert.equal((await autre.get(`/api/coach/athletes/${idA}/suivi`)).statut, 403, 'un autre coach reste hors dossier');
  await a.req('PUT', '/api/profil', { profil: { suiviCoach: false } });
  assert.equal((await alex.get(`/api/coach/athletes/${idA}/suivi`)).statut, 403, 'partage retiré : accès coupé');
});
