// Mesure chiffrée de la précision de distance du moteur sur des traces SIMULÉES (voir tests/simulation-gps.mjs).
// Usage : node scripts/mesurer-precision-gps.mjs   (aucun réseau, aucun appareil : résultat de simulation)
import { simuler, rejouer, SCENARIOS, deriveArret } from '../tests/simulation-gps.mjs';

const pct = (x, ref) => `${x >= ref ? '+' : ''}${(((x - ref) / ref) * 100).toFixed(1)} %`;
export function mesurer() {
  return Object.entries(SCENARIOS).map(([nom, o]) => {
    const sim = simuler(o);
    const sport = o.sport || 'course';
    const brut = rejouer(sim, { sport }), fil = rejouer(sim, { sport, filtre: true }), ap = rejouer(sim, { sport, filtre: true, autoPause: true });
    const arretS = sim.plagesArret.reduce((s, [a, b]) => s + (b - a) / 1000, 0);
    return {
      nom, ref: sim.distanceMesurableM, brut: brut.resume.distanceM, filtre: fil.resume.distanceM,
      deriveBrut: deriveArret(brut.tr, sim.plagesArret), deriveFiltre: deriveArret(fil.tr, sim.plagesArret),
      arretS, pauseAutoS: Math.round(ap.resume.pausesMs / 1000), autoPauses: ap.resume.autoPauses,
    };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const l = ['| Scénario (trace simulée) | Référence | Moteur sans filtre | Moteur avec filtre | Dérive à l’arrêt (sans → avec) | Pause auto (arrêt réel) |', '|---|---|---|---|---|---|'];
  for (const r of mesurer()) {
    l.push(`| ${r.nom} | ${Math.round(r.ref)} m | ${r.brut} m (${pct(r.brut, r.ref)}) | ${r.filtre} m (${pct(r.filtre, r.ref)}) | ${r.arretS ? `${Math.round(r.deriveBrut)} m → ${Math.round(r.deriveFiltre)} m` : '—'} | ${r.arretS ? `${r.pauseAutoS} s en ${r.autoPauses} pause(s) (${r.arretS} s)` : `${r.pauseAutoS} s`} |`);
  }
  console.log(l.join('\n'));
  console.log('\nRéférence = longueur vraie parcourue, moins le passage sans aucune position (tunnel), que RUNAX ne compte jamais par choix.');
}
