// Lot S6b : réglage de partage dédié (carnet de séries sous consentement, révocable) et liens de sortie
// (secrets, expirants, révocables, vue réduite et masquée). Comptes et traces fictifs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrerApp } from './aides-social.mjs';
import { distanceM } from '../shared/geo.mjs';

let S, lea, max, zoe, id;
const SERIES = [{ exercice: 'Squat (test)', repetitions: 8, chargeKg: 60 }];
before(async () => {
  S = await demarrerApp();
  lea = await S.compte('Léa (test)'); max = await S.compte('Max (test)'); zoe = await S.compte('Zoé (test)');
  await S.suivre(max, lea);
  id = await S.sortie(lea, { titre: 'Jambes (test)', visibilite: 'abonnes', series: SERIES, masquage: 500 });
});
after(() => S.fermer());

test('par défaut : aucun partage ; le tiers ne voit pas le carnet de séries', async () => {
  assert.deepEqual((await lea.get('/api/partage')).corps, { series: false, seriesLe: null, accusesLecture: false });
  assert.deepEqual((await max.get(`/api/activites/${id}`)).corps.series, []);
});

test('consentement : le tiers autorisé voit le carnet ; le non-abonné toujours rien ; révocation immédiate', async () => {
  const r = await lea.put('/api/partage', { series: true });
  assert.equal(r.statut, 200); assert.equal(r.corps.series, true); assert.ok(r.corps.seriesLe > 0);
  assert.deepEqual((await max.get(`/api/activites/${id}`)).corps.series, SERIES);
  assert.equal((await zoe.get(`/api/activites/${id}`)).statut, 404, 'un non-abonné ne voit pas la sortie, donc pas le carnet');
  // Le consentement ne rouvre ni les pauses, ni les lacunes, ni les interruptions.
  const d = (await max.get(`/api/activites/${id}`)).corps;
  assert.deepEqual([d.trace.pauses, d.trace.lacunes, d.trace.interruptions], [[], [], []]);
  assert.equal((await lea.put('/api/partage', { series: false })).corps.series, false);
  assert.deepEqual((await max.get(`/api/activites/${id}`)).corps.series, []);
});

test('le réglage est individuel : le consentement de Léa n’ouvre pas le carnet de Max', async () => {
  await lea.put('/api/partage', { series: true });
  const idMax = await S.sortie(max, { titre: 'Pompes (test)', visibilite: 'abonnes', series: SERIES });
  await S.suivre(lea, max);
  assert.deepEqual((await lea.get(`/api/activites/${idMax}`)).corps.series, []);
  await lea.put('/api/partage', { series: false });
});

let lien, lid;
test('lien : création par l’auteur seulement, sortie privée refusée', async () => {
  assert.equal((await max.post(`/api/activites/${id}/liens`, {})).statut, 404, 'un tiers ne crée pas de lien');
  const prive = await S.sortie(lea, { titre: 'Privée (test)' });
  const r = await lea.post(`/api/activites/${prive}/liens`, {});
  assert.equal(r.statut, 400); assert.equal(r.corps.erreur, 'sortie_privee');
  const ok = await lea.post(`/api/activites/${id}/liens`, { jours: 3 });
  assert.equal(ok.statut, 201, JSON.stringify(ok.corps));
  lien = ok.corps.url.split('/#/a/')[1]; lid = ok.corps.id;
  assert.ok(lien.length >= 40, 'jeton long et aléatoire');
  assert.ok(Math.abs(ok.corps.expireLe - Date.now() - 3 * 864e5) < 60e3);
  assert.equal(JSON.stringify(S.app.base.all('SELECT * FROM liens_activite')).includes(lien), false, 'le jeton n’est jamais stocké en clair');
});

test('vue par lien (sans session) : réduite, masquée, sans indexation ni cache', async () => {
  const r = await S.client().get(`/api/a/${lien}`);
  assert.equal(r.statut, 200);
  assert.match(r.entetes.get('x-robots-tag'), /noindex/);
  assert.equal(r.entetes.get('cache-control'), 'no-store');
  const cle = Object.keys(r.corps).sort();
  assert.deepEqual(cle, ['allureSecKm', 'apercu', 'auteur', 'carteVisible', 'distanceM', 'dureeMs', 'jour', 'masquee', 'sport', 'titre']);
  assert.equal(JSON.stringify(r.corps).includes('@'), false);
  const brut = (await lea.get(`/api/activites/${id}`)).corps.trace.segments;
  const dep = brut[0][0]; const arr = brut.at(-1).at(-1);
  for (const seg of r.corps.apercu) for (const [lat, lon] of seg) {
    assert.ok(distanceM({ lat, lon }, dep) > 495 && distanceM({ lat, lon }, arr) > 495, 'aperçu dans la zone masquée');
  }
});

test('lien : inconnu, expiré, retiré, ou sortie redevenue privée → 404 identique', async () => {
  const anon = S.client();
  const msg = (await anon.get('/api/a/jeton-inconnu')).corps;
  assert.equal((await anon.get('/api/a/jeton-inconnu')).statut, 404);
  S.app.base.run('UPDATE liens_activite SET expire_le = ? WHERE id = ?', Date.now() - 1, lid);
  const exp = await anon.get(`/api/a/${lien}`);
  assert.equal(exp.statut, 404); assert.deepEqual(exp.corps, msg);
  S.app.base.run('UPDATE liens_activite SET expire_le = ? WHERE id = ?', Date.now() + 1e6, lid);
  assert.equal((await anon.get(`/api/a/${lien}`)).statut, 200);
  S.app.base.run("UPDATE activites SET visibilite = 'prive' WHERE id = ?", id);
  assert.equal((await anon.get(`/api/a/${lien}`)).statut, 404, 'sortie redevenue privée');
  S.app.base.run("UPDATE activites SET visibilite = 'abonnes' WHERE id = ?", id);
  assert.equal((await max.del(`/api/activites/${id}/liens/${lid}`)).statut, 404, 'un tiers ne révoque pas');
  assert.equal((await anon.get(`/api/a/${lien}`)).statut, 200, 'toujours actif après tentative de tiers');
  assert.equal((await lea.del(`/api/activites/${id}/liens/${lid}`)).statut, 200);
  assert.equal((await anon.get(`/api/a/${lien}`)).statut, 404, 'retiré');
});

test('liste des liens réservée à l’auteur ; plafond de 5 liens actifs ; durée bornée à 30 jours', async () => {
  assert.equal((await max.get(`/api/activites/${id}/liens`)).statut, 404);
  const r = await lea.post(`/api/activites/${id}/liens`, { jours: 999 });
  assert.ok(r.corps.expireLe - Date.now() <= 30 * 864e5 + 60e3);
  for (let i = 0; i < 4; i++) assert.equal((await lea.post(`/api/activites/${id}/liens`, {})).statut, 201);
  assert.equal((await lea.post(`/api/activites/${id}/liens`, {})).statut, 400);
  assert.equal((await lea.get(`/api/activites/${id}/liens`)).corps.length, 5);
  assert.equal((await lea.del(`/api/activites/${id}/liens`)).statut, 200);
  assert.equal((await lea.get(`/api/activites/${id}/liens`)).corps.length, 0);
});

test('matrice : sans session, toutes les routes de partage refusent (sauf la vue par lien)', async () => {
  const anon = S.client();
  for (const [m, c] of [['get', '/api/partage'], ['put', '/api/partage'], ['get', `/api/activites/${id}/liens`], ['post', `/api/activites/${id}/liens`], ['del', `/api/activites/${id}/liens`], ['del', `/api/activites/${id}/liens/x`]]) {
    assert.equal((await anon[m](c, ...(m === 'get' || m === 'del' ? [] : [{}]))).statut, 401, `${m} ${c}`);
  }
});
