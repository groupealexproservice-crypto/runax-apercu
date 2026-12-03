// Connaissance de course de l'assistant : repères prudents, jamais avant la santé, et
// rien d'inventé quand le sujet n'est pas couvert.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { CONNAISSANCE, trouverConnaissance, reponseConnaissance, AVERTISSEMENT } from '../shared/connaissance.mjs';

const silencieux = { log: () => {}, error: () => {} };
const maintenant = Date.parse('2026-12-01T15:00:00Z');
const serveurs = [];

async function demarrer() {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-connaissance-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test' }, journal: silencieux, horloge: () => maintenant });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  serveurs.push({ app, dossier });
  return `http://127.0.0.1:${app.serveur.address().port}`;
}
after(() => { for (const { app, dossier } of serveurs) { app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); } });

function client(base) {
  let cookie = '';
  const req = async (methode, chemin, corps) => {
    const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { statut: r.status, corps: await r.json() };
  };
  return { get: (c) => req('GET', c), post: (c, b) => req('POST', c, b ?? {}) };
}

test('chaque entrée a un titre, un contenu et un identifiant unique', () => {
  const ids = CONNAISSANCE.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of CONNAISSANCE) {
    assert.ok(e.titre && e.reponse.length > 40, e.id);
    assert.ok(e.mots.length > 0, e.id);
  }
});

test('les questions courantes trouvent le bon repère', () => {
  const cas = {
    'Comment bien m’échauffer avant mes intervalles ?': 'echauffement',
    'Combien d’eau boire pendant une sortie ?': 'hydratation',
    'Que manger après la course ?': 'apres_seance',
    'Je veux augmenter mon volume trop vite': 'progression',
    'Une sortie longue, à quelle allure ?': 'sortie_longue',
    'Je n’ai jamais couru, par où commencer ?': 'debutant',
  };
  for (const [question, id] of Object.entries(cas)) assert.equal(trouverConnaissance(question, 1)[0]?.id, id, question);
});

test('un sujet hors couverture ne reçoit aucune réponse inventée', () => {
  assert.equal(reponseConnaissance('Quel temps fait-il demain ?'), null);
  assert.equal(reponseConnaissance(''), null);
  assert.deepEqual(trouverConnaissance('Quel temps fait-il demain ?'), []);
});

test('une réponse de connaissance porte toujours l’avertissement', () => {
  const r = reponseConnaissance('Combien d’eau boire ?');
  assert.ok(r.texte.endsWith(AVERTISSEMENT));
});

test('assistant en mode règles : répond sans clé d’IA et sans plan', async () => {
  const base = await demarrer();
  const c = client(base);
  assert.equal((await c.post('/api/inscription', { nom: 'Sam Test', courriel: 'sam@exemple.test', motDePasse: 'motdepasse1', conditions: true })).statut, 201);
  const r = await c.post('/api/assistant/messages', { texte: 'Combien d’eau boire pendant une sortie ?', cle: 'eau-12345' });
  assert.equal(r.statut, 200);
  const rep = r.corps.messages.at(-1);
  assert.equal(rep.mode, 'regles');
  assert.equal(rep.donnees.connaissance, 'hydratation');
  assert.match(rep.texte, /urine claire/);
});

test('une douleur reste traitée en priorité, même avec une question de conseil', async () => {
  const base = await demarrer();
  const c = client(base);
  await c.post('/api/inscription', { nom: 'Lou Test', courriel: 'lou@exemple.test', motDePasse: 'motdepasse1', conditions: true });
  const r = await c.post('/api/assistant/messages', { texte: 'j’ai mal au genou, un conseil d’échauffement ?', cle: 'douleur-12345' });
  const rep = r.corps.messages.at(-1);
  assert.equal(rep.donnees.sante, 'douleur');
  assert.equal(rep.donnees.connaissance, undefined);
  const profil = await c.get('/api/moi');
  assert.ok(profil.corps.utilisateur?.profil?.effortSuspendu || profil.corps.profil?.effortSuspendu, 'les recommandations d’effort doivent être suspendues');
});
