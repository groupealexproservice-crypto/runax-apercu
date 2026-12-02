import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contenuCoquille } from '../scripts/generer-coquille.mjs';

test('la liste hors ligne contient tous les fichiers de l’application', () => {
  const actuel = readFileSync(new URL('../web/sw-fichiers.js', import.meta.url), 'utf8');
  assert.equal(actuel, contenuCoquille(), 'Relancer : npm run coquille');
  for (const f of ['js/vues/activite.mjs', 'js/enregistreur.mjs', 'shared/track.mjs', 'vendor/leaflet/leaflet.js']) assert.ok(actuel.includes(`"${f}"`), f);
});
