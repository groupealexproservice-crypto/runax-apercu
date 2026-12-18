// Gabarit HTML des courriels (thème Zénith) : texte échappé, premier lien seul en bouton, aucune ressource externe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlCourriel } from '../server/courriel-gabarit.mjs';

test('courriel HTML : bouton, échappement, pas d’image ni de feuille externe', () => {
  const h = htmlCourriel({ objet: 'Confirme ton courriel BENEX ATHLETIC', texte: 'Bonjour <Camille>,\n\nConfirme ton courriel : https://exemple.test/#/compte/verifier/abc\n\nÀ bientôt.' });
  assert.match(h, /<a href="https:\/\/exemple\.test\/#\/compte\/verifier\/abc"[^>]*background:#c8f03c/);
  assert.match(h, /Bonjour &lt;Camille&gt;/);
  assert.doesNotMatch(h, /<img|<link|<script|@import|url\(/);
  assert.match(h, /contact@runax\.ca/);
});
