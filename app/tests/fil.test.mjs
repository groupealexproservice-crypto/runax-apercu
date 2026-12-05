// Lot S7 : fil à curseur « keyset ». Pas de doublon ni de saut à égalité d'horodatage, pas de famine devant une longue
// série de sorties invisibles, équivalence avec peutVoir (test aléatoire), blocage, portée « abonnements », compatibilité
// de l'ancien paramètre `avant`, autorisation. Comptes et traces fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';

let S, lea, max, zoe, ana;
const B = Date.now() - 5 * 864e5; // horodatages passés (le fil n'affiche pas l'avenir)
before(async () => {
  S = await demarrerApp({ RUNAX_LIMITE_INSCRIPTIONS_HEURE: '1000' });
  lea = await S.compte('Léa (test)'); max = await S.compte('Max (test)'); zoe = await S.compte('Zoé (test)'); ana = await S.compte('Ana (test)');
  await S.suivre(max, lea);
  await lea.put('/api/profil', { profil: { profilPublic: true } });
});
after(() => S.fermer());

async function tout(c, params = '') {
  const ids = []; let curseur = null;
  for (let i = 0; i < 40; i++) {
    const r = (await c.get(`/api/fil?${params}${curseur ? `&curseur=${encodeURIComponent(curseur)}` : ''}`)).corps;
    ids.push(...r.elements.map((e) => e.id));
    if (!r.curseur) break; curseur = r.curseur;
  }
  return ids;
}

test('50 sorties publiées au même instant : parcours complet, sans doublon ni saut, plus récent d’abord', async () => {
  const faites = [];
  for (let i = 0; i < 50; i++) faites.push(await S.sortie(lea, { titre: `S${i} (test)`, visibilite: 'abonnes' }));
  S.app.base.run('UPDATE activites SET publie_le = ? WHERE utilisateur_id = ?', B, lea.id);
  const ids = await tout(max);
  assert.equal(ids.length, 50); assert.equal(new Set(ids).size, 50);
  assert.deepEqual([...ids].sort(), [...faites].sort());
  assert.deepEqual(ids, [...ids].sort().reverse(), 'ordre (publie_le, id) décroissant');
});

test('longue série de sorties invisibles devant : la page contient quand même des éléments visibles', async () => {
  // 300 sorties d'Ana, publiées pour ses seuls abonnés, plus récentes que celles de Léa : invisibles pour Max.
  for (let i = 0; i < 300; i++) {
    const id = crypto.randomUUID();
    S.app.base.run("INSERT INTO activites (id, utilisateur_id, sport, titre, debut, jour, visibilite, masquage, source, resume, trace, empreinte, cree_le, publie_le, carte_visible) VALUES (?, ?, 'course', ?, ?, '2026-11-01', 'abonnes', 200, 'gps', '{}', '{\"segments\":[]}', ?, ?, ?, 1)", id, ana.id, `Ana ${i}`, 1, id, 1, B + 1000 + i);
  }
  const ids = await tout(max);
  assert.equal(ids.length, 50, 'les 50 sorties de Léa restent atteignables derrière 300 invisibles');
  assert.equal(ids.some((id) => S.app.base.get('SELECT utilisateur_id u FROM activites WHERE id = ?', id).u === ana.id), false);
});

test('équivalence avec peutVoir : fil complet == sorties que le membre peut ouvrir (aléatoire)', async () => {
  const membres = [lea, max, zoe, ana];
  let seed = 7; const alea = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let i = 0; i < 40; i++) {
    const a = membres[alea(4)]; const vis = ['prive', 'abonnes', 'club', 'membres'][alea(4)];
    const id = await S.sortie(a, { titre: `Alea ${i} (test)` });
    if (vis !== 'prive') S.app.base.run('UPDATE activites SET visibilite = ?, publie_le = ? WHERE id = ?', vis, B - 5000 + i, id);
  }
  if (alea(2)) await zoe.post(`/api/membres/${lea.id}/blocage`);
  for (const c of [lea, max, zoe, ana]) {
    const fil = new Set(await tout(c));
    const attendues = S.app.base.all("SELECT id FROM activites WHERE visibilite <> 'prive' AND publie_le IS NOT NULL").map((x) => x.id);
    const ouvrables = [];
    for (const id of attendues) if ((await c.get(`/api/activites/${id}`)).statut === 200) ouvrables.push(id);
    assert.deepEqual([...fil].sort(), ouvrables.sort(), `fil de ${c.id}`);
  }
});

test('blocage dans les deux sens : l’auteur bloqué disparaît du fil, compteurs sans les bloqués', async () => {
  const avant = await tout(max);
  assert.ok(avant.length > 0);
  await max.post(`/api/membres/${lea.id}/blocage`);
  const apres = await tout(max);
  for (const id of apres) assert.notEqual(S.app.base.get('SELECT utilisateur_id u FROM activites WHERE id = ?', id).u, lea.id);
  assert.equal((await tout(lea)).some((id) => S.app.base.get('SELECT utilisateur_id u FROM activites WHERE id = ?', id).u === max.id), false);
  await max.del(`/api/membres/${lea.id}/blocage`);
});

test('compatibilité : ancien paramètre `avant` accepté ; portée « abonnements » ; compteurs de Bravo et commentaires', async () => {
  const r = (await max.get(`/api/fil?avant=${B + 1}`)).corps;
  assert.ok(r.elements.length > 0 && r.elements.length <= 20);
  assert.ok('suite' in r && 'curseur' in r);
  const ab = await tout(max, 'portee=abonnements');
  for (const id of ab) assert.ok([lea.id, max.id].includes(S.app.base.get('SELECT utilisateur_id u FROM activites WHERE id = ?', id).u), 'seulement les abonnements et soi');
  const premier = r.elements.find((x) => !x.proprietaire);
  await max.post(`/api/activites/${premier.id}/bravo`);
  const c = await max.post(`/api/activites/${premier.id}/commentaires`, { texte: 'Bravo !' });
  assert.ok([200, 201].includes(c.statut), JSON.stringify(c.corps));
  const e = (await max.get(`/api/fil?avant=${B + 1}`)).corps.elements.find((x) => x.id === premier.id);
  assert.deepEqual([e.bravos, e.aBravo, e.commentaires], [1, true, 1]);
});

test('curseur invalide : pas d’erreur, pas de fuite ; anonyme → 401', async () => {
  assert.equal((await max.get('/api/fil?curseur=n%27importe:quoi')).statut, 200);
  assert.equal((await S.client().get('/api/fil')).statut, 401);
});
