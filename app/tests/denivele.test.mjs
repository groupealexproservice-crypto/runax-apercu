// Lot 9 : plan de course adapté au dénivelé d'un parcours enregistré.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  facteurPente, profilAltitude, morceauxPente, validerPente, pentesPassages, altitudeA, ecartLongueur,
} from '../shared/denivele.mjs';
import { planAllure, ecartPlan, morceauxPlan, comparerKilometres } from '../shared/strategie.mjs';

const M_PAR_DEG_LAT = 111194.9;

/** Parcours rectiligne de `longueurM`, un point tous les 10 m ; altitude donnée par `alt(d)`. */
function parcours(longueurM, alt, { sansAlt = () => false } = {}) {
  const seg = [];
  for (let d = 0; d <= longueurM; d += 10) {
    const p = { lat: 45.5 + d / M_PAR_DEG_LAT, lon: -73.57 };
    if (!sansAlt(d)) p.alt = alt(d);
    seg.push(p);
  }
  return { id: 'p1', nom: 'Essai', segments: [seg] };
}
// 10 km : plat, 2 km de montée à 3 %, 2 km de descente à 3 %, plat.
const vallonne = (d) => (d <= 3000 ? 50 : d <= 5000 ? 50 + (d - 3000) * 0.03 : d <= 7000 ? 110 - (d - 5000) * 0.03 : 50);

test('facteur de pente : montée, descente plafonnée, descente raide', () => {
  assert.equal(facteurPente(0), 1);
  assert.equal(Math.round(facteurPente(3) * 1000) / 1000, 1.105);
  assert.equal(Math.round(facteurPente(-3) * 1000) / 1000, 0.946);
  assert.equal(Math.round(facteurPente(-8) * 1000) / 1000, 0.9); // gain plafonné à 10 %
  assert.equal(Math.round(facteurPente(-15) * 1000) / 1000, 0.95); // descente raide : on freine
  assert.equal(facteurPente(-25), 1);
  assert.equal(facteurPente(40), facteurPente(25)); // borné
});

test('profil d’altitude : montée et descente, lissage du bruit, altitudes manquantes', () => {
  const pr = profilAltitude(parcours(10000, vallonne));
  assert.equal(pr.longueurM, 10000);
  assert.ok(Math.abs(pr.monteeM - 60) <= 2 && Math.abs(pr.descenteM - 60) <= 2, `${pr.monteeM} / ${pr.descenteM}`);
  assert.equal(pr.altMinM, 50);
  assert.ok(Math.abs(pr.altMaxM - 110) <= 1);
  assert.ok(Math.abs(altitudeA(pr, 4000) - 80) <= 1);
  // Bruit de ±3 m d'un point à l'autre sur un parcours plat : presque effacé par le lissage.
  const bruit = profilAltitude(parcours(5000, (d) => 30 + ((d / 10) % 2 ? 3 : -3)));
  assert.ok(bruit.monteeM < 10, `montée due au bruit : ${bruit.monteeM} m`);
  // Quelques altitudes manquantes : interpolées ; trop de manques ou parcours dessiné : pas de profil.
  const trous = profilAltitude(parcours(10000, vallonne, { sansAlt: (d) => d % 100 === 50 }));
  assert.ok(Math.abs(trous.monteeM - 60) <= 2);
  assert.equal(profilAltitude(parcours(10000, vallonne, { sansAlt: (d) => d % 20 === 0 })), null);
  assert.equal(profilAltitude({ segments: [[{ lat: 45.5, lon: -73.57 }, { lat: 45.6, lon: -73.57 }]] }), null);
  assert.equal(profilAltitude(parcours(300, () => 10)), null); // trop court
});

test('plan de course sur parcours vallonné : même temps final, montées plus lentes, descentes plus rapides', () => {
  const pr = profilAltitude(parcours(10000, vallonne));
  const pente = morceauxPente(pr);
  assert.equal(pente.length, 100);
  assert.deepEqual(validerPente(pente), pente);
  const plat = planAllure({ distanceM: 10000, tempsS: 3000 });
  const p = planAllure({ distanceM: 10000, tempsS: 3000, pente });
  assert.equal(p.passages.at(-1).tempsS, 3000);
  const al = p.passages.map((x) => x.allureSecKm);
  assert.ok(al[3] > plat.passages[3].allureSecKm + 20, `km 4 en montée : ${al[3]}`);
  assert.ok(al[5] < plat.passages[5].allureSecKm - 8, `km 6 en descente : ${al[5]}`);
  assert.ok(al[0] < 300, 'sur le plat, un peu plus vite que la moyenne pour compenser la montée');
  // Les annonces pendant la sortie suivent les mêmes passages.
  for (const x of p.passages) assert.ok(Math.abs(ecartPlan(p, x.distanceM, x.tempsS).ecartS) <= 1);
  assert.equal(ecartPlan(p, 4000, p.passages[3].tempsS + 20).statut, 'retard');
  // Et le résumé compare chaque kilomètre au plan ajusté.
  const kms = p.passages.map((x, i) => ({ n: x.n, distanceM: 1000, dureeMs: (x.tempsS - (p.passages[i - 1]?.tempsS || 0)) * 1000, partiel: false }));
  assert.ok(comparerKilometres(p, kms).every((k) => Math.abs(k.ecartS) <= 1));
  // Pente par kilomètre affichée dans le tableau.
  const pp = pentesPassages(pr, 10000, p.passages);
  assert.deepEqual(pp.map((x) => Math.round(x.penteMoyPct) + 0), [0, 0, 0, 3, 3, -3, -3, 0, 0, 0]);
});

test('stratégie et pente se combinent ; pente invalide ignorée ; parcours ramené à la distance de course', () => {
  const pr = profilAltitude(parcours(10000, vallonne));
  const m = morceauxPlan({ strategie: 'prudente', pente: morceauxPente(pr) });
  let debut = 0, somme = 0;
  for (const [fin, c] of m) { somme += (fin - debut) * c; debut = fin; }
  assert.ok(Math.abs(somme - 1) < 1e-9, 'moyenne pondérée de 1 : le temps final ne change pas');
  assert.equal(planAllure({ distanceM: 10000, tempsS: 3000, strategie: 'prudente', pente: morceauxPente(pr) }).passages.at(-1).tempsS, 3000);
  // Pente invalide (désordre, coefficient absurde, ne finit pas à 1) : plan à plat.
  for (const mauvaise of [[[0.5, 1], [0.4, 1], [1, 1]], [[1, 5]], [[0.5, 1]], 'x', []]) {
    assert.equal(validerPente(mauvaise), null);
    assert.deepEqual(planAllure({ distanceM: 10000, tempsS: 3000, pente: mauvaise }).passages, planAllure({ distanceM: 10000, tempsS: 3000 }).passages);
  }
  // Parcours de 10,4 km pour un 10 km : profil étiré proportionnellement.
  const long = profilAltitude(parcours(10400, (d) => vallonne(d / 1.04)));
  assert.ok(ecartLongueur(long, 10000) > 0.03);
  const pp = pentesPassages(long, 10000, planAllure({ distanceM: 10000, tempsS: 3000 }).passages);
  assert.equal(Math.round(pp[3].penteMoyPct * 1.04), 3);
});
