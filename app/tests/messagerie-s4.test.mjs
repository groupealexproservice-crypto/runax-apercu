// Lots S4/S5 (suite) : suppression de message, masquage de conversation, lecture explicite, sondage « nouveaux »,
// blocage effectif, signalement durci (autorisation, instantané, doublon, limite), limite de nouvelles conversations,
// matrice d'autorisation (anonyme et tiers non participant). Comptes fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';

let S, lea, max, eve, conv;
before(async () => {
  S = await demarrerApp({ RUNAX_ADMINS: 'admin-s4@exemple.test' });
  lea = await S.compte('Léa (test)'); max = await S.compte('Max (test)'); eve = await S.compte('Eve (test)');
  await S.suivre(lea, max); // Max est suivi par Léa : il peut recevoir de Léa (réglage par défaut « abonnements »)
  await S.suivre(max, lea);
  const r = await lea.post('/api/conversations', { destinataire: max.id, texte: 'Salut Max' });
  assert.equal(r.statut, 201, JSON.stringify(r.corps)); conv = r.corps.id;
});
after(() => S.fermer());

test('sondage « nouveaux » : curseur, ne marque rien comme lu ; lecture explicite à part', async () => {
  const a = (await max.get(`/api/conversations/${conv}/nouveaux`)).corps;
  assert.equal(a.messages.length, 1); assert.ok(a.curseur);
  assert.equal((await max.get('/api/moi')).corps.messagesNonLus, 1, 'le sondage ne lit pas');
  assert.equal((await max.get(`/api/conversations/${conv}/nouveaux?apres=${encodeURIComponent(a.curseur)}`)).corps.messages.length, 0);
  await lea.post(`/api/conversations/${conv}/messages`, { texte: 'Tu es là ?' });
  const b = (await max.get(`/api/conversations/${conv}/nouveaux?apres=${encodeURIComponent(a.curseur)}`)).corps;
  assert.deepEqual(b.messages.map((m) => m.texte), ['Tu es là ?']);
  assert.equal((await max.post(`/api/conversations/${conv}/lu`)).statut, 200);
  assert.equal((await max.get('/api/moi')).corps.messagesNonLus, 0);
});

test('suppression : seul l’auteur ; le contenu disparaît pour les deux ; plus de non-lu', async () => {
  const id = (await lea.post(`/api/conversations/${conv}/messages`, { texte: 'À effacer' })).corps.id;
  assert.equal((await max.del(`/api/conversations/${conv}/messages/${id}`)).statut, 403);
  assert.equal((await eve.del(`/api/conversations/${conv}/messages/${id}`)).statut, 404);
  assert.equal((await lea.del(`/api/conversations/${conv}/messages/${id}`)).statut, 200);
  for (const c of [lea, max]) {
    const m = (await c.get(`/api/conversations/${conv}`)).corps.messages.find((x) => x.id === id);
    assert.deepEqual([m.supprime, m.texte], [true, undefined]);
  }
  assert.equal(JSON.stringify(S.app.base.all('SELECT texte FROM messages WHERE id = ?', id)).includes('effacer'), false);
});

test('masquage : la conversation disparaît de la liste, revient avec un nouveau message, l’autre ne voit rien', async () => {
  assert.equal((await max.post(`/api/conversations/${conv}/masquer`)).statut, 200);
  assert.equal((await max.get('/api/conversations')).corps.filter((c) => c.dernier).length, 0);
  assert.equal((await lea.get('/api/conversations')).corps.filter((c) => c.dernier).length, 1, 'l’autre membre la voit toujours');
  await new Promise((ok) => setTimeout(ok, 5));
  await lea.post(`/api/conversations/${conv}/messages`, { texte: 'Je reviens' });
  assert.equal((await max.get('/api/conversations')).corps.filter((c) => c.dernier).length, 1, 'un nouveau message la fait revenir');
  assert.equal((await max.del(`/api/conversations/${conv}/masquer`)).statut, 200);
});

test('limite de nouvelles conversations : 10 par heure', async () => {
  const spam = await S.compte('Spammeur (test)');
  const cibles = [];
  for (let i = 0; i < 11; i++) { const c = await S.compte(`Cible ${i} (test)`); await c.put('/api/profil', { profil: { messages: 'membres' } }); cibles.push(c); }
  let dernier;
  for (const c of cibles) dernier = await spam.post('/api/conversations', { destinataire: c.id, texte: 'Salut' });
  assert.equal(dernier.statut, 429); assert.equal(dernier.corps.erreur, 'trop_de_conversations');
});

test('blocage effectif : plus de message dans les deux sens, conversation en lecture seule', async () => {
  const x = await S.compte('Xavier (test)'), y = await S.compte('Yvan (test)');
  await y.put('/api/profil', { profil: { messages: 'membres' } }); await x.put('/api/profil', { profil: { messages: 'membres' } });
  const c = (await x.post('/api/conversations', { destinataire: y.id, texte: 'Allo' })).corps.id;
  assert.equal((await y.post(`/api/membres/${x.id}/blocage`)).statut, 200);
  assert.equal((await x.post(`/api/conversations/${c}/messages`, { texte: 'Encore ?' })).statut, 403);
  assert.equal((await y.post(`/api/conversations/${c}/messages`, { texte: 'Non' })).statut, 403);
  assert.equal((await x.post('/api/conversations', { destinataire: y.id, texte: 'Nouvelle' })).statut, 403);
});

test('signalement : message d’une conversation dont on n’est pas membre → 404 ; propre contenu → 400', async () => {
  const id = (await lea.post(`/api/conversations/${conv}/messages`, { texte: 'Message qu’on signalera' })).corps.id;
  assert.equal((await eve.post('/api/signalements', { type: 'message', id, motif: 'test' })).statut, 404);
  assert.equal((await lea.post('/api/signalements', { type: 'message', id, motif: 'test' })).statut, 400);
  assert.equal((await max.post('/api/signalements', { type: 'message', id: 'inconnu', motif: 'x' })).statut, 404);
  assert.equal((await max.post('/api/signalements', { type: 'message', id, motif: '' })).statut, 400);
});

test('signalement : instantané conservé même si le message est supprimé ensuite ; doublon ignoré', async () => {
  const id = (await lea.post(`/api/conversations/${conv}/messages`, { texte: 'Contenu litigieux (test)' })).corps.id;
  assert.equal((await max.post('/api/signalements', { type: 'message', id, motif: 'Harcèlement' })).statut, 200);
  assert.equal((await max.post('/api/signalements', { type: 'message', id, motif: 'Harcèlement' })).statut, 200);
  assert.equal(S.app.base.get('SELECT COUNT(*) n FROM signalements WHERE cible_id = ?', id).n, 1);
  await lea.del(`/api/conversations/${conv}/messages/${id}`);
  const admin = await S.compte('Admin (test)', 'admin-s4@exemple.test');
  assert.equal((await eve.get('/api/admin/signalements')).statut, 403, 'un membre ordinaire n’y accède pas');
  const liste = (await admin.get('/api/admin/signalements')).corps.find((s) => s.cibleId === id);
  assert.equal(liste.instantane, 'Contenu litigieux (test)');
  assert.equal(liste.supprime, true);
  assert.equal(liste.auteur.nom, 'Léa (test)');
});

test('signalement : limite de 20 par heure ; publication privée non signalable par un tiers', async () => {
  const priv = await S.sortie(lea, { titre: 'Privée (test)' });
  assert.equal((await eve.post('/api/signalements', { type: 'activite', id: priv, motif: 'sonde' })).statut, 404, 'on ne sonde pas l’existence d’une sortie privée');
  const sig = await S.compte('Signaleur (test)');
  await lea.put('/api/profil', { profil: { profilPublic: true } });
  const ids = [];
  for (let i = 0; i < 21; i++) ids.push(await S.sortie(lea, { titre: `Pub ${i} (test)`, visibilite: 'membres' }));
  let dernier;
  for (const id of ids) dernier = await sig.post('/api/signalements', { type: 'activite', id, motif: 'test' });
  assert.equal(dernier.statut, 429);
});

test('matrice : anonyme → 401 ; tiers non participant → 404 ; sur toutes les routes de conversation', async () => {
  const anon = S.client();
  const routes = [['get', `/api/conversations/${conv}`], ['get', `/api/conversations/${conv}/nouveaux`], ['post', `/api/conversations/${conv}/lu`],
    ['post', `/api/conversations/${conv}/masquer`], ['del', `/api/conversations/${conv}/masquer`], ['post', `/api/conversations/${conv}/messages`],
    ['del', `/api/conversations/${conv}/messages/x`]];
  for (const [m, c] of routes) {
    assert.equal((await anon[m](c, ...(m === 'post' ? [{ texte: 'x' }] : []))).statut, 401, `anonyme ${m} ${c}`);
    assert.equal((await eve[m](c, ...(m === 'post' ? [{ texte: 'x' }] : []))).statut, 404, `tiers ${m} ${c}`);
  }
});
