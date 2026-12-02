// Rapport d'essai terrain : verdicts calculés à partir de mesures (aucune coordonnée).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rapportEssai, quantile } from '../shared/essai.mjs';

const debut = Date.parse('2026-12-05T14:00:00Z');
const serie = (de, a, pas, acc) => { const out = []; for (let t = de; t <= a; t += pas) out.push({ t, acc }); return out; };

test('quantiles', () => {
  assert.equal(quantile([3, 1, 2], 0.5), 2);
  assert.equal(quantile([], 0.5), null);
  assert.equal(quantile([0, 10], 0.9), 9);
});

test('version native : positions continues écran verrouillé, batterie mesurée, annonces confirmées', () => {
  const fin = debut + 20 * 60e3;
  const r = rapportEssai({ debut, fin, avecGps: true, sport: 'course', positions: serie(debut, fin, 1000, 6),
    caches: [{ debut: debut + 10 * 60e3, fin }], batterie: { debut: 0.9, fin: 0.87 }, annonces: { voix: 4, vibrations: 6 }, confirmations: { voix: true, vibrations: true } });
  const v = Object.fromEntries(r.verdicts.map((x) => [x.essai, x.resultat]));
  assert.deepEqual(v, { 'Précision GPS': 'ok', 'Régularité des positions': 'ok', 'Écran verrouillé / arrière-plan': 'ok', Batterie: 'ok', 'Annonces vocales': 'ok', Vibrations: 'ok' });
  assert.equal(r.mesures.batterie.baisseParHeurePct, 9);
  assert.equal(JSON.stringify(r).includes('lat'), false);
});

test('version web : le navigateur suspend le GPS écran verrouillé → échec signalé avec la coupure', () => {
  const fin = debut + 20 * 60e3;
  const r = rapportEssai({ debut, fin, avecGps: true, positions: serie(debut, debut + 10 * 60e3, 1000, 25),
    caches: [{ debut: debut + 10 * 60e3, fin: null }], batterie: null, annonces: { voix: 2, vibrations: 0 } });
  const v = Object.fromEntries(r.verdicts.map((x) => [x.essai, x]));
  assert.equal(v['Écran verrouillé / arrière-plan'].resultat, 'echec');
  assert.equal(v['Précision GPS'].resultat, 'a_verifier');
  assert.equal(v.Batterie.resultat, 'non_teste');
  assert.equal(v['Annonces vocales'].resultat, 'a_verifier', 'à confirmer par la personne');
  assert.equal(v.Vibrations.resultat, 'non_teste');
  assert.deepEqual(r.mesures.coupures, [{ aS: 600, dureeS: 600, pendantArrierePlan: true }]);
});

test('sortie sans GPS ou essai trop court en arrière-plan : non testé, jamais « réussi »', () => {
  const fin = debut + 5 * 60e3;
  const sans = rapportEssai({ debut, fin, avecGps: false, positions: [], caches: [] });
  assert.equal(sans.verdicts[0].resultat, 'non_teste');
  const court = rapportEssai({ debut, fin, avecGps: true, positions: serie(debut, fin, 2000, 8), caches: [{ debut: debut + 60e3, fin: debut + 90e3 }] });
  assert.equal(court.verdicts.find((x) => x.essai.startsWith('Écran')).resultat, 'non_teste');
});
