// Minimisation des données envoyées à l'IA : coordonnées retirées avant l'envoi (message et historique), aucun
// identifiant, courriel ni nom du membre dans la requête, message d'origine conservé. Faux service local, aucun appel réel.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { demarrerApp } from './aides-social.mjs';
import { caviarder } from '../shared/minimisation.mjs';

test('caviarder : courriel, lien, téléphone, code postal, carte, NAS ; texte courant intact', () => {
  const cas = [
    ['écris à jean.tremblay@exemple.com demain', 'courriel'], ['voir https://exemple.com/profil/12', 'lien'], ['www.exemple.ca/x', 'lien'],
    ['appelle-moi au (514) 555-0199', 'téléphone'], ['514-555-0199', 'téléphone'], ['+1 514 555 0199', 'téléphone'],
    ['j’habite H2X 1Y4', 'code postal'], ['h2x1y4', 'code postal'], ['carte 4111 1111 1111 1111', 'numéro'], ['NAS 123 456 789', 'numéro'],
  ];
  for (const [entree, quoi] of cas) { const r = caviarder(entree); assert.ok(r.retraits >= 1, `${quoi} : ${entree}`); assert.match(r.texte, /retiré/); }
  for (const sain of ['Je cours 5 km en 28 min 30 s', 'Marathon le 2027-05-30, objectif 3 h 45', 'Ma FC moyenne était de 152 bpm sur 12,4 km', 'Semaine 3 : 4 séances, 42 km']) {
    assert.deepEqual(caviarder(sain), { texte: sain, retraits: 0 }, sain);
  }
  assert.equal(caviarder('a@b.co et c@d.org').retraits, 2);
});

const corpsRecus = [];
const faux = createServer((req, res) => {
  let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
    corpsRecus.push(b);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content: [{ type: 'text', text: 'Réponse de test.' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 100, output_tokens: 20 } }));
  });
});
await new Promise((ok) => faux.listen(0, '127.0.0.1', ok));
after(() => { faux.closeAllConnections?.(); faux.close(); });

test('requête réelle vers le faux service : aucune coordonnée, aucun identifiant ; l’original reste en base', async () => {
  const S = await demarrerApp({ ANTHROPIC_API_KEY: 'cle-fictive-de-test', RUNAX_IA_MODELE: 'modele-fictif-de-test', ANTHROPIC_BASE_URL: `http://127.0.0.1:${faux.address().port}`, RUNAX_IA_PRIX_ENTREE_USD_MTOK: '3', RUNAX_IA_PRIX_SORTIE_USD_MTOK: '15' });
  after(S.fermer);
  const c = await S.compte('Marie Gagnon (test)', 'marie.gagnon@exemple.test');
  await c.post('/api/assistant/consentement', { accepte: true });
  const r1 = await c.post('/api/assistant/messages', { texte: 'Mon courriel est marie.gagnon@exemple.test, tél. 514-555-0199, H2X 1Y4. Je prépare un 10 km.' });
  assert.equal(r1.statut, 200, JSON.stringify(r1.corps));
  const r2 = await c.post('/api/assistant/messages', { texte: 'Et pour la récupération ?' });
  assert.equal(r2.statut, 200);
  assert.equal(corpsRecus.length, 2, 'le faux service a bien été appelé');
  for (const corps of corpsRecus) {
    for (const interdit of ['marie.gagnon', '514-555-0199', 'H2X 1Y4', c.id, 'Marie Gagnon']) assert.equal(corps.includes(interdit), false, `« ${interdit} » ne doit pas partir chez le service d'IA`);
  }
  assert.ok(corpsRecus[1].includes('[courriel retiré]') && corpsRecus[1].includes('[téléphone retiré]'), 'l’historique est caviardé aussi');
  assert.ok(corpsRecus[0].includes('10 km'), 'le contenu utile est conservé');
  const stocke = S.app.base.get("SELECT contenu FROM assistant_messages WHERE utilisateur_id = ? AND role = 'athlete' ORDER BY cree_le LIMIT 1", c.id).contenu;
  assert.ok(stocke.includes('marie.gagnon@exemple.test'), 'le message d’origine reste chez BENEX ATHLETIC, non modifié');
});
