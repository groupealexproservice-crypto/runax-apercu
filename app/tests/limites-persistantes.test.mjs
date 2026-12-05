// Limiteur anti-abus persistant : les quotas survivent à un redémarrage, sont partagés entre exemplaires qui utilisent
// la même base, ne contiennent ni adresse IP ni courriel en clair, et gardent une taille bornée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerLimiteur } from '../server/securite.mjs';
import { ouvrirBase } from '../server/db.mjs';
import { creerApp } from '../server/app.mjs';

function baseTemp() {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-lp-'));
  return { dossier, base: ouvrirBase(dossier), nettoyer(b) { b.db.close(); rmSync(dossier, { recursive: true, force: true }); } };
}

test('persistant : fenêtre glissante identique à la version mémoire', () => {
  const { base, nettoyer } = baseTemp();
  let t = 1e12;
  const l = creerLimiteur({ fenetreMs: 1000, max: 2, horloge: () => t, base, nom: 'essai' });
  const m = creerLimiteur({ fenetreMs: 1000, max: 2, horloge: () => t });
  for (const x of [l, m]) { x.noter('a'); x.noter('a'); }
  assert.deepEqual([l.depasse('a'), m.depasse('a')], [true, true]);
  assert.equal(l.depasse('b'), false);
  t += 1001;
  assert.deepEqual([l.depasse('a'), m.depasse('a')], [false, false], 'les essais sortent de la fenêtre');
  l.noter('a'); l.noter('a'); assert.equal(l.depasse('a'), true);
  l.effacer('a'); assert.equal(l.depasse('a'), false);
  nettoyer(base);
});

test('persistant : partagé entre deux limiteurs (deux exemplaires) et conservé après réouverture de la base', () => {
  const { dossier, base } = baseTemp();
  const a = creerLimiteur({ fenetreMs: 3600e3, max: 3, base, nom: 'oublis' });
  for (let i = 0; i < 3; i++) a.noter('203.0.113.7');
  base.db.close();
  const base2 = ouvrirBase(dossier); // « redémarrage »
  const b = creerLimiteur({ fenetreMs: 3600e3, max: 3, base: base2, nom: 'oublis' });
  assert.equal(b.depasse('203.0.113.7'), true, 'le quota survit au redémarrage');
  assert.equal(creerLimiteur({ fenetreMs: 3600e3, max: 3, base: base2, nom: 'autre' }).depasse('203.0.113.7'), false, 'un limiteur n’empiète pas sur un autre');
  base2.db.close(); rmSync(dossier, { recursive: true, force: true });
});

test('persistant : aucune adresse ni courriel en clair dans la base ; taille bornée', () => {
  const { base, nettoyer } = baseTemp();
  const l = creerLimiteur({ fenetreMs: 3600e3, max: 5, base, nom: 'confidentialite' });
  for (let i = 0; i < 40; i++) l.noter('claire@exemple.test');
  l.noter('198.51.100.9');
  const lignes = base.all('SELECT * FROM limites_evenements');
  assert.ok(!JSON.stringify(lignes).includes('claire') && !JSON.stringify(lignes).includes('198.51'), 'clés hachées');
  assert.ok(lignes.filter((x) => x.cle === lignes[0].cle).length <= 5, 'au plus max lignes par clé');
  assert.equal(l.taille(), 2);
  nettoyer(base);
});

const post = (base, chemin, corps) => fetch(base + chemin, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
test('serveur : le quota « mot de passe oublié » survit au redémarrage complet du serveur', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-lp-srv-'));
  const env = { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_LIMITE_OUBLIS_HEURE: '2' };
  const lancer = async () => { const app = creerApp({ env, journal: { log: () => {}, error: () => {} } }); await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok)); return { app, base: `http://127.0.0.1:${app.serveur.address().port}` }; };
  let s = await lancer();
  assert.equal((await post(s.base, '/api/mot-de-passe-oublie', { courriel: 'personne@exemple.test' })).status, 200);
  assert.equal((await post(s.base, '/api/mot-de-passe-oublie', { courriel: 'personne@exemple.test' })).status, 200);
  assert.equal((await post(s.base, '/api/mot-de-passe-oublie', { courriel: 'personne@exemple.test' })).status, 429);
  s.app.serveur.closeAllConnections(); await s.app.fermer();
  s = await lancer();
  assert.equal((await post(s.base, '/api/mot-de-passe-oublie', { courriel: 'personne@exemple.test' })).status, 429, 'toujours limité après redémarrage');
  s.app.serveur.closeAllConnections(); await s.app.fermer(); rmSync(dossier, { recursive: true, force: true });
});
