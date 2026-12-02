// Segments : création, passages détectés automatiquement, sens inverse ignoré, zone masquée protégée,
// classement limité aux sorties visibles, droits de suppression.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-troncons-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${app.serveur.address().port}`;
});
after(() => { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); });

function client() {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { req, get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b) };
}
async function compte(nom, courriel) { const c = client(); await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true }); return c; }
let jour = 0;
async function sortie(c, { vitesse = 3, secondes = 900, inverser = false } = {}) {
  const tr = courseFictive({ secondes, vitesse, debut: Date.UTC(2026, 10, 1, 12) + (jour += 1) * 86400e3 });
  const { candidats, dernierBonT, dernierFix, ...trace } = tr;
  if (inverser) {
    const pts = trace.segments.flat().reverse();
    trace.segments = [pts.map((p, i) => ({ ...p, t: pts[pts.length - 1].t + i * 1000 }))];
  }
  const r = await c.post('/api/activites', { id: crypto.randomUUID(), trace, titre: 'Sortie fictive (test)' });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  return r.corps.activite.id;
}

test('segments : passages automatiques, sens inverse ignoré, zone masquée, classement visible seulement', async () => {
  const a = await compte('Segment A', 'segment-a@exemple.test');
  const b = await compte('Segment B', 'segment-b@exemple.test');
  for (const c of [a, b]) await c.put('/api/profil', { profil: { profilPublic: true } });
  const act1 = await sortie(a); // 2 700 m vers le nord à 3 m/s
  // Segment partagé qui commencerait dans la zone masquée autour du départ : refusé.
  const masque = await a.post('/api/troncons', { activiteId: act1, debutM: 50, finM: 1200, nom: 'Trop près du départ', public: true });
  assert.equal(masque.statut, 400);
  assert.equal(masque.corps.erreur, 'zone_masquee');
  assert.equal((await a.post('/api/troncons', { activiteId: act1, debutM: 500, finM: 600, nom: 'Trop court', public: false })).statut, 400);
  // Segment partagé correct, de 500 m à 1 700 m.
  const cree = await a.post('/api/troncons', { activiteId: act1, debutM: 500, finM: 1700, nom: 'Montée du parc (test)', public: true });
  assert.equal(cree.statut, 201, JSON.stringify(cree.corps));
  assert.equal(cree.corps.passages, 1, 'trouvé dans la sortie d’origine');
  const id = cree.corps.troncon.id;
  // Nouvelle sortie plus rapide : passage détecté à l'enregistrement, nouveau record personnel.
  const act2 = await sortie(a, { vitesse: 4 });
  const passages = (await a.get(`/api/activites/${act2}/troncons`)).corps;
  assert.equal(passages.length, 1);
  assert.equal(passages[0].recordPersonnel, true);
  assert.ok(Math.abs(passages[0].dureeMs / 1000 - 1200 / 4) < 15, `${passages[0].dureeMs}`);
  // Même chemin en sens inverse : aucun passage.
  const inverse = await sortie(a, { inverser: true });
  assert.equal((await a.get(`/api/activites/${inverse}/troncons`)).corps.length, 0);
  // B court le segment plus vite, mais sa sortie reste privée : A ne la voit pas au classement.
  const actB = await sortie(b, { vitesse: 5 });
  let d = (await a.get(`/api/troncons/${id}`)).corps;
  assert.deepEqual(d.classement.map((x) => x.athlete.nom), ['Segment A'], 'la sortie privée de B n’apparaît pas');
  assert.equal(d.mesEfforts.length, 2);
  assert.ok(d.monRecordMs > 0);
  assert.deepEqual((await b.get(`/api/troncons/${id}`)).corps.classement.map((x) => x.athlete.nom), ['Segment B'], 'chacun voit son propre effort');
  // A publie ses sorties, B publie la sienne : le classement apparaît, du plus rapide au plus lent.
  for (const x of [act1, act2]) await a.post(`/api/activites/${x}/publication`, { visibilite: 'membres', titre: 'Sortie publiée (test)' });
  await b.post(`/api/activites/${actB}/publication`, { visibilite: 'membres', titre: 'Sortie publiée (test)' });
  d = (await a.get(`/api/troncons/${id}`)).corps;
  assert.deepEqual(d.classement.map((x) => [x.rang, x.athlete.nom]), [[1, 'Segment B'], [2, 'Segment A']]);
  // Blocage : B disparaît du classement de A.
  await a.post(`/api/membres/${(await b.get('/api/moi')).corps.id}/blocage`);
  assert.deepEqual((await a.get(`/api/troncons/${id}`)).corps.classement.map((x) => x.athlete.nom), ['Segment A']);
  assert.equal((await b.get(`/api/troncons/${id}`)).statut, 404, 'segment du compte qui m’a bloqué : invisible');
  // Liste et suppression.
  assert.equal((await a.get('/api/troncons')).corps[0].mesPassages, 2);
  assert.equal((await a.req('DELETE', `/api/troncons/${id}`)).statut, 200);
  assert.equal((await a.get(`/api/troncons/${id}`)).statut, 404);
});

test('segment privé : seulement les sorties de sa créatrice, invisible des autres', async () => {
  const c = await compte('Segment C', 'segment-c@exemple.test');
  const d = await compte('Segment D', 'segment-d@exemple.test');
  const act = await sortie(c);
  await sortie(d);
  const cree = await c.post('/api/troncons', { activiteId: act, debutM: 100, finM: 1100, nom: 'Mon tour privé (test)', public: false });
  assert.equal(cree.statut, 201);
  assert.equal(cree.corps.passages, 1);
  assert.equal((await d.get(`/api/troncons/${cree.corps.troncon.id}`)).statut, 404);
  assert.equal((await d.req('DELETE', `/api/troncons/${cree.corps.troncon.id}`)).statut, 404);
});
