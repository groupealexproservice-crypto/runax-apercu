// Parcours « Ajouter une course » de bout en bout sur le vrai serveur, horloge contrôlée :
// aperçu, confirmation unique, aperçu périmé, coaching (le coach valide la version exacte),
// coach hors dossier, résultat, bilan, annulation ciblée. Comptes de test fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';
import { ajouterJours, jourSemaine } from '../shared/dates.mjs';
import { toutesSeances } from '../shared/plan.mjs';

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
const q5k = (debut) => ({ objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut, duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 28 * 60, creneaux: { 1: 45, 3: 50, 6: 60 } });

before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-plan-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'camille@exemple.test,autre.coach@exemple.test', RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_COACH_NOM: 'Camille' },
    journal: silencieux, horloge: () => maintenant,
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); app.base?.fermer?.(); rmSync(dossier, { recursive: true, force: true }); });

async function athleteAvecPlan(nom, courriel) {
  maintenant = Date.parse('2026-12-01T15:00:00Z');
  const a = await compte(nom, courriel);
  await a.req('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto' } });
  const r = await a.post('/api/plan', { questionnaire: q5k('2026-12-01'), cle: cle() });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  assert.equal(r.corps.plan.version, 1);
  assert.equal(r.corps.plan.semaines.length, 52);
  return { a, plan: r.corps.plan };
}

test('gratuit : aperçu puis confirmation, une seule application malgré le double envoi', async () => {
  const { a, plan } = await athleteAvecPlan('Lina Test', 'lina@exemple.test');
  // Fin du 3e mois : lundi de S13. Course test 10 km le dimanche de S21.
  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  // À l'ouverture, aucune séance faite depuis deux semaines : le recalcul hebdomadaire consolide (v2).
  const v0 = (await a.get('/api/plan')).corps.plan.version;
  assert.equal(v0, 2);
  assert.equal((await a.get('/api/plan/historique')).corps.changements[0].type, 'recalcul');
  const date = ajouterJours(plan.semaines[20].debut, 6);
  const course = { nom: '10 km du printemps (test)', date, fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'finir' };
  const ap = await a.post('/api/plan/courses/apercu', { course });
  assert.equal(ap.statut, 200, JSON.stringify(ap.corps));
  assert.equal(ap.corps.version, v0);
  assert.ok(ap.corps.apercu.preavis.complet);
  assert.ok(ap.corps.apercu.changements.length > 3);
  assert.equal((await a.get('/api/plan')).corps.plan.version, v0, 'l’aperçu n’écrit rien');
  // Ambigu : sans intention ni date exacte, le serveur demande les données.
  const inc = await a.post('/api/plan/courses/apercu', { course: { nom: '10 km', distanceM: 10000, fuseau: 'America/Toronto' } });
  assert.equal(inc.statut, 400);
  assert.ok(inc.corps.details.date && inc.corps.details.intention && inc.corps.details.type);

  // Double clic : deux envois identiques en même temps → un seul changement.
  const k = cle();
  const [r1, r2] = await Promise.all([1, 2].map(() => a.post('/api/plan/courses', { course, versionAttendue: v0, cle: k })));
  assert.deepEqual([r1.statut, r2.statut].sort(), [200, 200]);
  assert.equal(r1.corps.changement.id, r2.corps.changement.id);
  // Reprise réseau : même clé plus tard → même réponse, aucune nouvelle version.
  const r3 = await a.post('/api/plan/courses', { course, versionAttendue: v0, cle: k });
  assert.equal(r3.corps.rejoue, true);
  const apres = (await a.get('/api/plan')).corps.plan;
  assert.equal(apres.version, v0 + 1);
  assert.equal(toutesSeances(apres).filter((s) => s.type === 'competition' && s.date === date).length, 1);
  const s21 = apres.semaines[20].seances;
  assert.equal(s21.length, 3, 'trois sorties, course comprise');
  // Aperçu périmé : confirmer sur la version précédente est refusé.
  const vieux = await a.post('/api/plan/courses', { course: { ...course, date: ajouterJours(date, 21) }, versionAttendue: v0, cle: cle() });
  assert.equal(vieux.statut, 409);
  assert.equal(vieux.corps.erreur, 'version_perimee');
  const hist = (await a.get('/api/plan/historique')).corps.changements;
  assert.equal(hist.filter((c) => c.type === 'ajout_course').length, 1);
  assert.equal(hist[0].auteur.role, 'athlete');

  // Après la course : un footing non rattaché ne la clôt pas ; le résultat GPS exige la sortie du jour.
  maintenant = Date.parse(`${date}T20:00:00Z`);
  const tr = courseFictive({ secondes: 3600, vitesse: 2.8, debut: Date.parse(`${date}T13:00:00Z`) });
  const { candidats, dernierBonT, dernierFix, ...trace } = tr;
  const act = await a.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Course fictive de test', jour: date });
  assert.equal(act.statut, 201, JSON.stringify(act.corps));
  const idCourse = toutesSeances(apres).find((s) => s.type === 'competition' && s.date === date).id;
  maintenant = Date.parse(`${ajouterJours(date, 1)}T15:00:00Z`);
  const res = await a.post(`/api/plan/courses/${encodeURIComponent(idCourse)}/resultat`, { statut: 'terminee', source: 'gps', activiteId: act.corps.activite.id, versionAttendue: v0 + 1, cle: cle() });
  assert.equal(res.statut, 200, JSON.stringify(res.corps));
  const lie = (await a.get(`/api/activites/${act.corps.activite.id}`)).corps;
  assert.equal((lie.activite || lie).seanceId, idCourse, 'sortie rattachée explicitement');
  // Bilan avec douleur : propositions prudentes, recommandations d'effort suspendues.
  const bilan = await a.post(`/api/plan/courses/${encodeURIComponent(idCourse)}/bilan`, { ressenti: 7, recuperation: 'bonne', douleur: true, versionAttendue: v0 + 2, cle: cle() });
  assert.equal(bilan.statut, 200, JSON.stringify(bilan.corps));
  assert.ok(bilan.corps.propositions.every((p) => p.action === 'supprimer'));
  assert.ok((await a.get('/api/moi')).corps.profil.effortSuspendu);
});

test('coaching : le coach valide la version exacte ; aperçu périmé et coach hors dossier refusés', async () => {
  const { a, plan } = await athleteAvecPlan('Noah Test', 'noah@exemple.test');
  const alex = await compte('Camille (test)', 'camille@exemple.test');
  const autre = await compte('Autre coach (test)', 'autre.coach@exemple.test');
  const equipe = await compte('Équipe (test)', 'equipe@exemple.test');
  const idA = (await a.get('/api/moi')).corps.id;
  assert.equal((await alex.get(`/api/coach/athletes/${idA}/plan`)).statut, 403, 'hors dossier avant l’assignation');
  assert.equal((await equipe.post('/api/admin/dossiers', { athlete: 'noah@exemple.test', coach: 'camille@exemple.test', formule: 'formule1' })).statut, 200);
  assert.equal((await alex.get(`/api/coach/athletes/${idA}/plan`)).statut, 200);
  assert.equal((await autre.get(`/api/coach/athletes/${idA}/plan`)).statut, 403, 'un autre coach reste hors dossier');
  assert.equal((await a.get('/api/plan')).corps.coaching.statut, 'actif');

  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  const date = ajouterJours(plan.semaines[20].debut, 6);
  const course = { nom: '10 km (test)', date, fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'chrono', tempsVise: 58 * 60 };
  const ap = await a.post('/api/plan/courses/apercu', { course });
  assert.equal(ap.corps.validationCoach, true);
  const dem = await a.post('/api/plan/courses', { course, versionAttendue: ap.corps.version, cle: cle() });
  assert.equal(dem.statut, 202, JSON.stringify(dem.corps));
  assert.equal(dem.corps.enAttente, true);
  assert.equal((await a.get('/api/plan')).corps.plan.version, 1, 'rien n’est appliqué avant le coach');
  const dossiers = (await alex.get('/api/coach/dossiers')).corps;
  const d = dossiers.find((x) => x.athlete.id === idA);
  // Deux demandes : le recalcul hebdomadaire (proposé par BENEX ATHLETIC, jamais imposé à un athlète suivi) et la course.
  assert.deepEqual(d.demandes.map((x) => x.type).sort(), ['ajout_course', 'recalcul']);
  assert.equal(d.demandes.find((x) => x.type === 'recalcul').auteur.role, 'systeme');
  const idDemande = d.demandes.find((x) => x.type === 'ajout_course').id;
  assert.equal((await autre.post(`/api/coach/changements/${idDemande}/decision`, { decision: 'valider' })).statut, 403);
  const ok = await alex.post(`/api/coach/changements/${idDemande}/decision`, { decision: 'valider', commentaire: 'Bon choix, reste prudent au départ.' });
  assert.equal(ok.statut, 200, JSON.stringify(ok.corps));
  const p2 = (await a.get('/api/plan')).corps.plan;
  assert.equal(p2.version, 2);
  assert.equal(p2.validation.statut, 'validee');
  assert.equal(p2.validation.par, 'Camille (test)');
  assert.equal(p2.validation.version, 2);

  // Un aperçu fait sur la version 2 ne peut pas écraser une validation plus récente du coach (version 3).
  const ap2 = await a.post('/api/plan/courses/apercu', { course: { ...course, nom: 'Sortie du club (test)', type: 'club', intention: 'finir', date: ajouterJours(date, 28) } });
  assert.equal(ap2.corps.version, 2);
  assert.equal((await alex.post(`/api/coach/plans/${p2.id}/validation`, { versionAttendue: 2, commentaire: 'Allures revues' })).statut, 200);
  const perime = await a.post('/api/plan/courses', { course: { ...course, nom: 'Sortie du club (test)', type: 'club', intention: 'finir', date: ajouterJours(date, 28) }, versionAttendue: 2, cle: cle() });
  assert.equal(perime.statut, 409);
  // Demande en attente devenue périmée : le coach ne peut pas la valider.
  const dem2 = await a.post('/api/plan/courses', { course: { ...course, nom: 'Sortie du club (test)', type: 'club', intention: 'finir', date: ajouterJours(date, 28) }, versionAttendue: 3, cle: cle() });
  assert.equal(dem2.statut, 202);
  const s = toutesSeances((await a.get('/api/plan')).corps.plan).find((x) => x.date > ajouterJours(date, 35) && jourSemaine(x.date) === 1);
  const libre = ajouterJours(s.date, 1);
  assert.equal((await a.post('/api/plan/deplacer', { seanceId: s.id, date: libre, versionAttendue: 3, cle: cle() })).statut, 200);
  const val = await alex.post(`/api/coach/changements/${dem2.corps.changement.id}/decision`, { decision: 'valider' });
  assert.equal(val.statut, 409);
  assert.equal(val.corps.erreur, 'version_perimee');
});

test('annulation ciblée d’un ajustement sur les séances à venir', async () => {
  const { a, plan } = await athleteAvecPlan('Iris Test', 'iris@exemple.test');
  maintenant = Date.parse(`${plan.semaines[12].debut}T15:00:00Z`);
  const date = ajouterJours(plan.semaines[20].debut, 6);
  const course = { nom: '10 km (test)', date, fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'finir' };
  const r = await a.post('/api/plan/courses', { course, versionAttendue: 1, cle: cle() });
  assert.equal(r.statut, 200, JSON.stringify(r.corps));
  const ann = await a.post(`/api/plan/changements/${r.corps.changement.id}/annuler`, { versionAttendue: 2, cle: cle() });
  assert.equal(ann.statut, 200, JSON.stringify(ann.corps));
  const p3 = ann.corps.plan;
  assert.equal(p3.version, 3);
  assert.deepEqual(p3.semaines[20].seances.map((s) => s.id), plan.semaines[20].seances.map((s) => s.id));
  assert.equal(p3.courses[0].statut, 'annulee');
  const hist = (await a.get('/api/plan/historique')).corps.changements;
  assert.deepEqual(hist.slice(0, 2).map((c) => c.type), ['annulation_changement', 'ajout_course']);
});
