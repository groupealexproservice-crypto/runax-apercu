// Messagerie entre amis (type SMS) : sortie partagée sans jamais exposer une sortie privée, clé d'envoi
// (pas de doublon au renvoi), « Vu », une notification par série, derniers messages d'abord,
// limite anti-spam. Comptes de test fictifs, trace synthétique.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';

let app, base, dossier;
before(async () => {
  dossier = mkdtempSync(path.join(tmpdir(), 'runax-messagerie-'));
  app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: { log: () => {}, error: () => {} } });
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
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}), put: (c, b) => req('PUT', c, b ?? {}) };
}
async function compte(nom, courriel) {
  const c = client();
  assert.equal((await c.post('/api/inscription', { nom, courriel, motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  c.id = (await c.get('/api/moi')).corps.id;
  return c;
}
const trace = () => { const { candidats, dernierBonT, dernierFix, ...t } = courseFictive({ secondes: 900 }); return t; };
const notifsMessage = async (c) => (await c.get('/api/notifications')).corps.elements.filter((n) => n.type === 'message');

let lea, max, conv, sortie;
test('mise en place : Max suit Léa (demande acceptée), Léa enregistre une sortie privée', async () => {
  lea = await compte('Léa (test)', 'lea-m@exemple.test');
  max = await compte('Max (test)', 'max-m@exemple.test');
  assert.equal((await max.post(`/api/membres/${lea.id}/suivre`)).corps.statut, 'en_attente');
  assert.equal((await lea.post(`/api/demandes/${max.id}`, { decision: 'accepter' })).statut, 200);
  const a = await lea.post('/api/activites', { id: crypto.randomUUID(), trace: trace(), titre: 'Sortie du matin (test)', source: 'gps' });
  assert.equal(a.statut, 201, JSON.stringify(a.corps));
  sortie = a.corps.id || a.corps.activite?.id;
  assert.ok(sortie);
});

test('partage d’une sortie privée : refusé, rien n’est envoyé', async () => {
  const r = await lea.post('/api/conversations', { destinataire: max.id, activite: sortie, texte: 'Regarde !' });
  assert.equal(r.statut, 403);
  assert.equal(r.corps.erreur, 'partage_impossible');
  assert.deepEqual((await max.get('/api/conversations')).corps, []);
});

test('sortie publiée pour les abonnés : partagée dans la conversation, résumé visible par Max', async () => {
  assert.equal((await lea.post(`/api/activites/${sortie}/publication`, { visibilite: 'abonnes' })).statut, 200);
  const r = await lea.post('/api/conversations', { destinataire: max.id, activite: sortie, cle: 'cle-partage-0001' });
  assert.equal(r.statut, 201, JSON.stringify(r.corps));
  conv = r.corps.id;
  const vue = (await max.get(`/api/conversations/${conv}`)).corps;
  assert.equal(vue.messages.length, 1);
  assert.equal(vue.messages[0].activite.titre, 'Sortie du matin (test)');
  assert.equal(vue.messages[0].activite.auteur.nom, 'Léa (test)');
  assert.equal((await max.get('/api/conversations')).corps[0].dernier.texte, 'Sortie partagée');
});

test('clé d’envoi : un renvoi réseau n’ajoute pas de doublon', async () => {
  const a = await lea.post(`/api/conversations/${conv}/messages`, { texte: 'On court samedi ?', cle: 'cle-envoi-0002' });
  const b = await lea.post(`/api/conversations/${conv}/messages`, { texte: 'On court samedi ?', cle: 'cle-envoi-0002' });
  assert.equal(a.corps.id, b.corps.id);
  const vue = (await lea.get(`/api/conversations/${conv}`)).corps;
  assert.equal(vue.messages.filter((m) => m.texte === 'On court samedi ?').length, 1);
});

test('« Vu » et une notification par série de messages non lus', async () => {
  // Max a lu le premier message ; Léa en a envoyé un second : une seule notification de plus.
  let vue = (await lea.get(`/api/conversations/${conv}`)).corps;
  assert.ok(vue.messages.every((m) => m.vu === undefined), 'accusés de lecture désactivés par défaut : aucun « Vu »');
  // Accusés réciproques : il faut que les deux membres les aient activés.
  await lea.put('/api/partage', { accusesLecture: true });
  vue = (await lea.get(`/api/conversations/${conv}`)).corps;
  assert.ok(vue.messages.every((m) => m.vu === undefined), 'un seul des deux a activé : toujours aucun « Vu »');
  await max.put('/api/partage', { accusesLecture: true });
  vue = (await lea.get(`/api/conversations/${conv}`)).corps;
  assert.equal(vue.messages.at(-1).vu, false, 'pas encore lu par Max');
  assert.equal(vue.messages[0].vu, true, 'le premier a été lu');
  await lea.post(`/api/conversations/${conv}/messages`, { texte: 'Vers 9 h ?' });
  assert.equal((await notifsMessage(max)).length, 2, 'une au premier message, une à la nouvelle série');
  await max.get(`/api/conversations/${conv}`);
  vue = (await lea.get(`/api/conversations/${conv}`)).corps;
  assert.ok(vue.messages.every((m) => m.vu === true));
  assert.ok(vue.messages.every((m) => m.deMoi), 'Max n’a encore rien écrit');
  // Réponse de Max : Léa reçoit une notification.
  assert.equal((await max.post(`/api/conversations/${conv}/messages`, { texte: 'Parfait, à samedi.' })).statut, 201);
  assert.equal((await notifsMessage(lea)).length, 1);
  assert.equal((await max.get(`/api/conversations/${conv}`)).corps.messages.at(-1).vu, false);
});

test('sortie redevenue privée : le message reste, la sortie devient indisponible', async () => {
  app.base.run("UPDATE activites SET visibilite = 'prive' WHERE id = ?", sortie);
  const m = (await max.get(`/api/conversations/${conv}`)).corps.messages.find((x) => x.activite);
  assert.deepEqual(m.activite, { id: sortie, indisponible: true });
});

test('longue conversation : les 200 derniers messages d’abord, puis la page précédente', async () => {
  const t0 = Date.now() - 10 * 86400e3;
  for (let i = 0; i < 230; i++) app.base.run('INSERT INTO messages (id, conversation_id, auteur_id, texte, cree_le) VALUES (?, ?, ?, ?, ?)', `ancien-${i}`, conv, lea.id, `Ancien ${i}`, t0 + i * 1000);
  const page = (await max.get(`/api/conversations/${conv}`)).corps;
  assert.equal(page.messages.length, 200);
  assert.equal(page.plusAnciens, true);
  assert.equal(page.messages.at(-1).texte, 'Parfait, à samedi.', 'le plus récent est en bas');
  const avant = (await max.get(`/api/conversations/${conv}?avant=${page.messages[0].creeLe}`)).corps;
  assert.equal(avant.plusAnciens, false);
  assert.equal(avant.messages[0].texte, 'Ancien 0');
});

test('anti-spam : au-delà de 30 messages par minute, refus 429', async () => {
  let dernier;
  for (let i = 0; i < 31; i++) dernier = await max.post(`/api/conversations/${conv}/messages`, { texte: `Message ${i}` });
  assert.equal(dernier.statut, 429);
  assert.equal(dernier.corps.erreur, 'trop_de_messages');
});
