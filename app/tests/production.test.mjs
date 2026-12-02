// Mise en production : sauvegarde cohérente avec rotation, santé du serveur, dossier de données obligatoire en ligne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { creerApp } from '../server/app.mjs';
import { sauvegarder, derniereSauvegarde } from '../server/sauvegarde.mjs';
import { lireConfig } from '../server/config.mjs';

test('sauvegarde : copie lisible de la base, une par jour, rotation', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-sauvegarde-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  await fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: 'Sauvegarde Test', courriel: 'sauvegarde@exemple.test', motDePasse: 'motdepasse1', conditions: true }) });
  const jour = Date.parse('2026-12-01T12:00:00Z');
  for (let i = 0; i < 4; i++) sauvegarder(app.base, dossier, { garder: 3, maintenant: jour + i * 86400e3 });
  const copies = readdirSync(path.join(dossier, 'sauvegardes')).sort();
  assert.deepEqual(copies, ['runax-2026-12-02.sqlite', 'runax-2026-12-03.sqlite', 'runax-2026-12-04.sqlite']);
  const db = new DatabaseSync(path.join(dossier, 'sauvegardes', copies.at(-1)), { readOnly: true });
  assert.equal(db.prepare('SELECT nom FROM utilisateurs').get().nom, 'Sauvegarde Test');
  db.close();
  assert.equal(derniereSauvegarde(dossier).jour, '2026-12-04');
  // Santé : sans donnée personnelle.
  const s = await (await fetch(`${base}/api/sante`)).json();
  assert.equal(s.ok, true);
  assert.equal(s.base, 'ok');
  assert.equal(JSON.stringify(s).includes('@'), false);
  app.serveur.close(); rmSync(dossier, { recursive: true, force: true });
});

test('en ligne (cookie sécurisé), le dossier de données doit être explicite', () => {
  assert.throws(() => lireConfig({ RUNAX_COOKIE_SECURE: '1' }), /RUNAX_DONNEES est obligatoire/);
  assert.doesNotThrow(() => lireConfig({ RUNAX_COOKIE_SECURE: '1', RUNAX_DONNEES: '/srv/runax-donnees' }));
});

test('limites par adresse derrière le proxy de l’hébergeur : inscriptions et connexions', async () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-limites-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', RUNAX_SAUVEGARDES: '0', RUNAX_PROXY_CONFIANCE: '1' }, journal: { log: () => {}, error: () => {} } });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  const inscrire = (i, ip) => fetch(`${base}/api/inscription`, { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json', 'X-Forwarded-For': `${ip}, 10.0.0.1` },
    body: JSON.stringify({ nom: `Limite ${i}`, courriel: `limite-${ip}-${i}@exemple.test`, motDePasse: 'motdepasse1', conditions: true }) }).then((r) => r.status);
  const statuts = [];
  for (let i = 0; i < 11; i++) statuts.push(await inscrire(i, '203.0.113.7'));
  assert.deepEqual(statuts.slice(0, 10), Array(10).fill(201));
  assert.equal(statuts[10], 429, 'onzième compte de la même adresse dans l’heure : refusé');
  assert.equal(await inscrire(99, '198.51.100.4'), 201, 'une autre adresse n’est pas touchée');
  // Boutique : réservée aux membres connectés.
  assert.equal((await fetch(`${base}/api/boutique`)).status, 401);
  app.serveur.close(); rmSync(dossier, { recursive: true, force: true });
});
