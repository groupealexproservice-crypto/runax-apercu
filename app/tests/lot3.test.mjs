// Lot 3 : fil privé avec le coach, lien de profil révocable, Découvrir (consentement),
// invitations de recrutement, liste d'attente des événements. Comptes de test fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';

let app, base, dossier;
const courriels = [];
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-lot3-'));
  app = creerApp({
    env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_ADMINS: 'equipe3@exemple.test', RUNAX_COACHS: 'camille3@exemple.test,autre3@exemple.test', RUNAX_ORIGINE: 'https://app.exemple.test', RUNAX_SANS_GARDE_DEMARRAGE: '1' },
    journal: { log: (m) => courriels.push(String(m)), error: () => {} },
  });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps, { sansCookie = false } = {}) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie && !sansCookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { req, get: (c, o) => req('GET', c, undefined, o), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b), del: (c) => req('DELETE', c) };
}
async function compte(nom, courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  c.id = (await c.get('/api/moi')).corps.id;
  return c;
}
let equipe, alex, autre;
test('préparation : équipe et coachs de test', async () => {
  equipe = await compte('Équipe (test)', 'equipe3@exemple.test');
  alex = await compte('Camille (test)', 'camille3@exemple.test');
  autre = await compte('Autre coach (test)', 'autre3@exemple.test');
});

test('fil privé avec le coach : suivi actif requis, messages signés, coach hors dossier refusé, historique gardé', async () => {
  const a = await compte('Maya Test', 'maya3@exemple.test');
  assert.equal((await a.get('/api/coaching/fil')).corps.statut, 'gratuit');
  assert.equal((await a.post('/api/coaching/fil', { texte: 'Bonjour' })).statut, 403);
  await equipe.post('/api/admin/dossiers', { athlete: 'maya3@exemple.test', coach: 'camille3@exemple.test', formule: 'formule2' });
  const k = `msg-${crypto.randomUUID()}`;
  const m1 = await a.post('/api/coaching/fil', { texte: 'Je fais un 10 km dans deux mois, ça te va ?', cle: k });
  assert.equal(m1.statut, 201);
  assert.equal((await a.post('/api/coaching/fil', { texte: 'Je fais un 10 km dans deux mois, ça te va ?', cle: k })).corps.rejoue, true);
  assert.ok(courriels.some((c) => c.includes('À : camille3@exemple.test') && c.includes('Réponds dans BENEX ATHLETIC')), 'courriel de notification au coach (mode console)');
  assert.equal((await autre.get(`/api/coach/athletes/${a.id}/fil`)).statut, 403);
  assert.equal((await autre.post(`/api/coach/athletes/${a.id}/fil`, { texte: 'Intrusion' })).statut, 403);
  const rep = await alex.post(`/api/coach/athletes/${a.id}/fil`, { texte: 'Oui, garde le 5 km comme objectif principal.' });
  assert.equal(rep.statut, 201);
  assert.equal(rep.corps.message.signature, 'Camille (test) · coach');
  const fil = (await a.get('/api/coaching/fil')).corps;
  assert.deepEqual(fil.messages.map((m) => m.role), ['athlete', 'coach']);
  assert.equal(fil.peutEcrire, true);
  // Fin du suivi : l'athlète garde l'historique, n'écrit plus ; le coach perd l'accès.
  await equipe.post('/api/admin/dossiers', { athlete: 'maya3@exemple.test', statut: 'termine' });
  const fin = (await a.get('/api/coaching/fil')).corps;
  assert.equal(fin.messages.length, 2);
  assert.equal(fin.peutEcrire, false);
  assert.equal((await a.post('/api/coaching/fil', { texte: 'Encore là ?' })).statut, 403);
  assert.equal((await alex.get(`/api/coach/athletes/${a.id}/fil`)).statut, 403);
});

test('lien de profil : seulement un profil public, aucun courriel, retrait qui coupe l’accès', async () => {
  const a = await compte('Noé Test', 'noe3@exemple.test');
  assert.equal((await a.post('/api/profil/lien')).statut, 400, 'profil privé par défaut');
  await a.put('/api/profil', { profil: { profilPublic: true, bio: 'Coureur du dimanche (test)', sports: ['course'], quartier: 'Montréal', objectifs: ['5k'], objectifsVisibles: true } });
  const { url } = (await a.post('/api/profil/lien')).corps;
  const jeton = url.split('/p/')[1];
  const vu = await a.get(`/api/p/${jeton}`, { sansCookie: true });
  assert.equal(vu.statut, 200);
  assert.equal(vu.corps.nom, 'Noé Test');
  assert.deepEqual(vu.corps.objectifs, ['5k']);
  assert.equal(JSON.stringify(vu.corps).includes('@'), false, 'aucun courriel');
  // Profil redevenu privé : le lien ne montre plus rien.
  await a.put('/api/profil', { profil: { profilPublic: false } });
  assert.equal((await a.get(`/api/p/${jeton}`, { sansCookie: true })).statut, 404);
  await a.put('/api/profil', { profil: { profilPublic: true } });
  assert.equal((await a.get(`/api/p/${jeton}`, { sansCookie: true })).statut, 200);
  // Retrait du lien : accès coupé ; un nouveau lien remplace l'ancien.
  await a.del('/api/profil/lien');
  assert.equal((await a.get(`/api/p/${jeton}`, { sansCookie: true })).statut, 404);
  const nouveau = (await a.post('/api/profil/lien')).corps.url.split('/p/')[1];
  await a.post('/api/profil/lien');
  assert.equal((await a.get(`/api/p/${nouveau}`, { sansCookie: true })).statut, 404, 'un nouveau lien désactive le précédent');
});

test('Découvrir : choix explicite, blocage respecté ; invitations seulement si ouvert, sans relance', async () => {
  const x = await compte('Inès Test', 'ines3@exemple.test');
  const y = await compte('Yann Test', 'yann3@exemple.test');
  await x.put('/api/profil', { profil: { profilPublic: true, sports: ['course', 'trail'], quartier: 'Québec' } });
  let d = (await y.get('/api/decouvrir')).corps;
  assert.equal(d.athletes.some((p) => p.nom === 'Inès Test'), false, 'pas dans Découvrir sans le choisir');
  await x.put('/api/profil', { profil: { decouvrable: true } });
  d = (await y.get('/api/decouvrir?sport=trail&ville=qué')).corps;
  assert.ok(d.athletes.some((p) => p.nom === 'Inès Test'));
  assert.equal((await y.get('/api/decouvrir?sport=velo')).corps.athletes.some((p) => p.nom === 'Inès Test'), false);
  assert.equal(JSON.stringify(d).includes('@exemple'), false);
  await x.post(`/api/membres/${y.id}/blocage`);
  assert.equal((await y.get('/api/decouvrir')).corps.athletes.some((p) => p.nom === 'Inès Test'), false, 'blocage respecté');
  // Invitations : fermé par défaut, puis ouvert ; pas de relance ; seule l'équipe invite au Club.
  const z = await compte('Zoé Test', 'zoe3@exemple.test');
  assert.equal((await equipe.post('/api/invitations', { destinataireId: z.id })).statut, 403);
  await z.put('/api/profil', { profil: { ouvertInvitations: true } });
  assert.equal((await y.post('/api/invitations', { destinataireId: z.id })).statut, 403, 'un membre ne recrute pas pour le Club');
  const inv = await equipe.post('/api/invitations', { destinataireId: z.id, message: 'Viens courir avec nous (test).' });
  assert.equal(inv.statut, 201);
  assert.equal((await equipe.post('/api/invitations', { destinataireId: z.id })).statut, 409);
  const recues = (await z.get('/api/invitations')).corps;
  assert.equal(recues.length, 1);
  assert.equal(recues[0].cible.type, 'club');
  assert.equal(JSON.stringify(recues).includes('@'), false, 'courriel masqué');
  assert.equal((await z.post(`/api/invitations/${recues[0].id}`, { action: 'accepter' })).corps.statut, 'acceptee');
  assert.equal((await z.get('/api/moi')).corps.club, 'membre');
});

test('événement complet : liste d’attente, place libérée attribuée dans l’ordre', async () => {
  const debut = Date.now() + 3 * 86400e3;
  const ev = await equipe.post('/api/evenements', { type: 'sortie', titre: 'Sortie test complète', debut, lieu: 'Parc (test)', places: 1 });
  assert.equal(ev.statut, 201, JSON.stringify(ev.corps));
  const id = ev.corps.id;
  const p1 = await compte('Premier Test', 'p1@exemple.test');
  const p2 = await compte('Second Test', 'p2@exemple.test');
  const p3 = await compte('Troisième Test', 'p3@exemple.test');
  assert.equal((await p1.post(`/api/evenements/${id}/inscription`, { statut: 'inscrit' })).corps.statut, 'inscrit');
  assert.equal((await p2.post(`/api/evenements/${id}/inscription`, { statut: 'inscrit' })).corps.statut, 'attente');
  assert.equal((await p3.post(`/api/evenements/${id}/inscription`, { statut: 'inscrit' })).corps.statut, 'attente');
  const vu = (await p3.get(`/api/evenements/${id}`)).corps;
  assert.equal(vu.evenement?.rangAttente ?? vu.rangAttente, 2);
  await p1.del(`/api/evenements/${id}/inscription`);
  const e2 = (await p2.get(`/api/evenements/${id}`)).corps;
  assert.equal(e2.evenement?.monStatut ?? e2.monStatut, 'inscrit');
  assert.ok((await p2.get('/api/notifications')).corps.elements.some((n) => /place s’est libérée/.test(n.texte)));
});
