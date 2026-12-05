// Présentation d'une sortie : titres selon l'heure locale, chiffres réellement mesurés seulement,
// sorties incomplètes ou sans GPS annoncées. Aucune valeur inventée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggererTitre, chiffresCles, legendeProposee, periodeDeLaJournee } from '../shared/presentation.mjs';

// 2026-12-05 : 8 h, 13 h et 23 h à Montréal (UTC−5)
const huit = Date.parse('2026-12-05T13:00:00Z');
const midi = Date.parse('2026-12-05T18:00:00Z');
const nuit = Date.parse('2026-12-06T04:00:00Z');

test('titre : type de séance puis partie de la journée, à l’heure locale', () => {
  assert.equal(periodeDeLaJournee(huit, 'America/Toronto'), 'du matin');
  assert.equal(periodeDeLaJournee(midi, 'America/Toronto'), 'de midi');
  assert.equal(periodeDeLaJournee(nuit, 'America/Toronto'), '');
  assert.equal(suggererTitre({ type: 'intervalles', debutMs: huit, fuseau: 'America/Toronto' }), 'Séance d’intervalles du matin');
  assert.equal(suggererTitre({ debutMs: nuit, fuseau: 'America/Toronto' }), 'Sortie');
  assert.equal(suggererTitre({ type: 'inconnu', sport: 'marche', debutMs: null }), 'Marche');
});

test('chiffres clés : une mesure absente est dite « non mesurée », jamais estimée', () => {
  const c = chiffresCles({ distanceM: null, dureeMs: 1800000, allureSecKm: null, pausesMs: 0, kilometres: [] });
  assert.equal(c[0].valeur, 'non mesurée');
  assert.equal(c.find((x) => x.libelle === 'Allure moyenne'), undefined);
  assert.equal(c.find((x) => x.libelle === 'Pauses'), undefined);
});

test('chiffres clés : pauses et kilomètres seulement quand ils sont significatifs', () => {
  const c = chiffresCles({ distanceM: 10000, dureeMs: 3000000, allureSecKm: 300, pausesMs: 120000, kilometres: [{ partiel: false }, { partiel: false }, { partiel: true }] });
  assert.ok(c.some((x) => x.libelle === 'Pauses'));
  assert.equal(c.find((x) => x.libelle === 'Kilomètres').valeur, '2');
});

test('description : sortie incomplète et sortie sans GPS sont annoncées', () => {
  const inc = legendeProposee({ distanceM: 5000, dureeMs: 1500000, allureSecKm: 300, complet: false, gps: true });
  assert.match(inc, /incomplète/);
  const sansGps = legendeProposee({ distanceM: null, dureeMs: 1200000, gps: false, complet: true });
  assert.match(sansGps, /sans GPS/);
  assert.doesNotMatch(sansGps, /km/);
});

test('description : complète, sans invention, avec la distance réelle', () => {
  const t = legendeProposee({ distanceM: 10000, dureeMs: 3000000, allureSecKm: 300, complet: true, gps: true, pausesMs: 0 });
  assert.match(t, /10/);
  assert.doesNotMatch(t, /incomplète|sans GPS|non mesurée/);
  assert.equal(legendeProposee(null), '');
});
