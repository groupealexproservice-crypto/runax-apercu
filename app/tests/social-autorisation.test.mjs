// Amis (abonnements et demandes) et blocage : règles d'autorisation entre membres, profil privé par défaut,
// listes protégées, limite de demandes. Comptes fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';

let S, a, b, c, d;
before(async () => {
  S = await demarrerApp({ RUNAX_LIMITE_INSCRIPTIONS_HEURE: '1000' });
  a = await S.compte('Alice (test)'); b = await S.compte('Bob (test)'); c = await S.compte('Chloé (test)'); d = await S.compte('Dan (test)');
});
after(() => S.fermer());

test('profil privé par défaut : demande en attente ; le profil, les sorties et les listes restent fermés', async () => {
  const id = await S.sortie(a, { titre: 'Sortie d’Alice (test)', visibilite: 'abonnes' });
  assert.equal((await b.post(`/api/membres/${a.id}/suivre`)).corps.statut, 'en_attente');
  const p = (await b.get(`/api/membres/${a.id}`)).corps;
  assert.equal(p.acces, false); assert.equal(p.activites, undefined);
  assert.equal((await b.get(`/api/membres/${a.id}/abonnes`)).statut, 403);
  assert.equal((await b.get(`/api/activites/${id}`)).statut, 404, 'une demande en attente ne donne aucun accès');
  assert.equal(JSON.stringify((await b.get('/api/fil')).corps).includes(id), false);
});

test('demandes : seule la personne suivie les voit et les traite ; idempotence ; refus silencieux', async () => {
  assert.deepEqual((await a.get('/api/demandes')).corps.map((x) => x.id), [b.id]);
  assert.deepEqual((await c.get('/api/demandes')).corps, []);
  assert.equal((await c.post(`/api/demandes/${b.id}`, { decision: 'accepter' })).statut, 404, 'un tiers ne traite pas la demande d’autrui');
  assert.equal((await b.post(`/api/demandes/${b.id}`, { decision: 'accepter' })).statut, 404, 'on n’accepte pas sa propre demande');
  assert.equal((await b.post(`/api/membres/${a.id}/suivre`)).corps.statut, 'en_attente', 'double envoi : même état');
  assert.equal(S.app.base.get('SELECT COUNT(*) n FROM notifications WHERE utilisateur_id = ? AND type = ?', a.id, 'demande').n, 1, 'une seule notification');
  assert.equal((await a.post(`/api/demandes/${b.id}`, { decision: 'accepter' })).statut, 200);
  assert.equal((await b.get(`/api/membres/${a.id}`)).corps.acces, true);
  assert.equal((await a.post(`/api/demandes/${b.id}`, { decision: 'accepter' })).statut, 404, 'déjà traitée');
});

test('retrait : on retire ses propres abonnements et abonnés, jamais ceux d’autrui', async () => {
  await S.suivre(c, a);
  assert.equal((await d.del(`/api/abonnes/${c.id}`)).statut, 200); // Dan n'a pas Chloé comme abonnée : sans effet
  assert.equal((await c.get(`/api/membres/${a.id}`)).corps.acces, true, 'l’abonnement de Chloé à Alice est intact');
  assert.equal((await a.del(`/api/abonnes/${c.id}`)).statut, 200);
  assert.equal((await c.get(`/api/membres/${a.id}`)).corps.acces, false);
});

test('blocage : coupe les abonnements dans les deux sens, rend le bloqueur introuvable, interdit de suivre', async () => {
  await S.suivre(c, a); await S.suivre(a, c);
  assert.equal((await a.post(`/api/membres/${c.id}/blocage`)).statut, 200);
  assert.equal((await c.get(`/api/membres/${a.id}`)).statut, 404, 'le bloqueur n’existe plus pour le bloqué');
  assert.equal((await c.post(`/api/membres/${a.id}/suivre`)).statut, 404);
  assert.equal((await a.post(`/api/membres/${c.id}/suivre`)).statut, 403, 'il faut débloquer d’abord');
  assert.deepEqual((await c.get('/api/membres?q=Alice')).corps, [], 'absent de la recherche');
  assert.equal((await a.get('/api/blocages')).corps.length, 1);
  assert.deepEqual((await c.get('/api/blocages')).corps, [], 'la liste des blocages est privée');
  assert.equal((await a.del(`/api/membres/${c.id}/blocage`)).statut, 200);
  assert.equal((await c.get(`/api/membres/${a.id}`)).statut, 200);
});

test('limite : 60 demandes d’abonnement par heure', async () => {
  const spam = await S.compte('Spam (test)');
  const cibles = []; for (let i = 0; i < 61; i++) cibles.push(await S.compte(`Cible ${i} (test)`));
  let dernier;
  for (const t of cibles) dernier = await spam.post(`/api/membres/${t.id}/suivre`);
  assert.equal(dernier.statut, 429); assert.equal(dernier.corps.erreur, 'trop_de_demandes');
});

test('matrice : anonyme → 401 sur toutes les routes sociales', async () => {
  const anon = S.client();
  const routes = [['get', '/api/membres?q=ab'], ['get', `/api/membres/${a.id}`], ['get', `/api/membres/${a.id}/abonnes`], ['get', `/api/membres/${a.id}/abonnements`],
    ['post', `/api/membres/${a.id}/suivre`], ['del', `/api/membres/${a.id}/suivre`], ['del', `/api/abonnes/${a.id}`], ['get', '/api/demandes'], ['post', `/api/demandes/${a.id}`],
    ['post', `/api/membres/${a.id}/blocage`], ['del', `/api/membres/${a.id}/blocage`], ['get', '/api/blocages'], ['get', '/api/conversations'], ['post', '/api/conversations'],
    ['get', '/api/groupes'], ['post', '/api/groupes'], ['get', '/api/notifications'], ['post', '/api/signalements']];
  for (const [m, ch] of routes) assert.equal((await anon[m](ch, ...(m === 'post' ? [{}] : []))).statut, 401, `${m} ${ch}`);
});
