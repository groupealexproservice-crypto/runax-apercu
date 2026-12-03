// Lot S8 : pagination keyset et regroupement des notifications ; pagination des commentaires.
// Comptes fictifs (exemple.test) ; simulation locale seulement.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';

const S = await demarrerApp({ RUNAX_LIMITE_INSCRIPTIONS_HEURE: '1000' });
after(() => S.fermer());

async function publierVisible(c, titre) {
  await c.put('/api/profil', { profil: { profilPublic: true } });
  return S.sortie(c, { titre, visibilite: 'membres' });
}

test('notifications : pagination par curseur sans doublon ni saut', async () => {
  const a = await S.compte('Notif A', 'notif-a@exemple.test');
  const id = await publierVisible(a, 'Sortie notif');
  for (let i = 0; i < 5; i++) {
    const m = await S.compte(`Fan ${i}`, `fan${i}@exemple.test`);
    assert.equal((await m.post(`/api/activites/${id}/bravo`)).statut, 200);
  }
  for (let i = 0; i < 3; i++) {
    const m = await S.compte(`Com ${i}`, `com${i}@exemple.test`);
    assert.equal((await m.post(`/api/activites/${id}/commentaires`, { texte: `Commentaire ${i}` })).statut, 201);
  }
  const p1 = await a.get('/api/notifications?limite=3');
  assert.equal(p1.statut, 200);
  assert.ok(Array.isArray(p1.corps.elements));
  assert.ok(p1.corps.curseur, 'curseur pour la page suivante');
  assert.ok(p1.corps.nonLues >= 1);
  const ids1 = new Set(p1.corps.elements.flatMap((n) => n.ids || [n.id]));
  const p2 = await a.get(`/api/notifications?limite=3&curseur=${encodeURIComponent(p1.corps.curseur)}`);
  assert.equal(p2.statut, 200);
  for (const n of p2.corps.elements) {
    for (const idN of n.ids || [n.id]) assert.equal(ids1.has(idN), false, 'pas de doublon entre pages');
  }
});

test('notifications : regroupement des bravos sur la même sortie', async () => {
  const a = await S.compte('Regroup A', 'regroup-a@exemple.test');
  const id = await publierVisible(a, 'Sortie regroupée');
  for (let i = 0; i < 4; i++) {
    const m = await S.compte(`Bravo ${i}`, `bravo${i}@exemple.test`);
    assert.equal((await m.post(`/api/activites/${id}/bravo`)).statut, 200);
  }
  const page = await a.get('/api/notifications?limite=20');
  const bravos = page.corps.elements.filter((n) => n.type === 'bravo' && (n.lien || '').includes(id));
  assert.ok(bravos.length >= 1);
  const g = bravos[0];
  assert.ok(g.compte >= 2, `attendu un groupe (≥2), reçu compte=${g.compte}`);
  assert.match(g.texte, /personnes ont réagi/);
  assert.equal(g.ids.length, g.compte);
});

test('notifications : marquage lu par ids seulement', async () => {
  const a = await S.compte('Lu A', 'lu-a@exemple.test');
  const b = await S.compte('Lu B', 'lu-b@exemple.test');
  const id = await publierVisible(a, 'Sortie lu');
  assert.equal((await b.post(`/api/activites/${id}/bravo`)).statut, 200);
  const avant = await a.get('/api/notifications');
  const n = avant.corps.elements.find((x) => x.type === 'bravo');
  assert.ok(n && !n.lu);
  const r = await a.post('/api/notifications/lues', { ids: n.ids });
  assert.equal(r.statut, 200);
  assert.equal(r.corps.nonLues, 0);
  const apres = await a.get('/api/notifications');
  assert.ok(apres.corps.elements.every((x) => x.lu));
});

test('commentaires : pagination keyset', async () => {
  const a = await S.compte('Com A', 'compa@exemple.test');
  const id = await publierVisible(a, 'Sortie com');
  for (let i = 0; i < 6; i++) {
    const m = await S.compte(`Auteur ${i}`, `auteurcom${i}@exemple.test`);
    assert.equal((await m.post(`/api/activites/${id}/commentaires`, { texte: `Texte ${i}` })).statut, 201);
  }
  const p1 = await a.get(`/api/activites/${id}/commentaires?limite=3`);
  assert.equal(p1.corps.elements.length, 3);
  assert.ok(p1.corps.curseur);
  const p2 = await a.get(`/api/activites/${id}/commentaires?limite=3&curseur=${encodeURIComponent(p1.corps.curseur)}`);
  assert.equal(p2.corps.elements.length, 3);
  const ids = [...p1.corps.elements, ...p2.corps.elements].map((c) => c.id);
  assert.equal(new Set(ids).size, 6, 'six commentaires distincts sur deux pages');
});
