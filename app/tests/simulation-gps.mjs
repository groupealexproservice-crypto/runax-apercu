// Simulateur de traces GPS FICTIVES pour mesurer la précision du moteur (shared/track.mjs).
// Tout est déterministe (générateur pseudo-aléatoire à graine) : les chiffres sont reproductibles.
// Ce n'est PAS un essai sur téléphone : le bruit est un modèle, pas un vrai récepteur GPS.
import * as T from '../shared/track.mjs';
import { distanceM } from '../shared/geo.mjs';

const R = 6371008.8, RAD = Math.PI / 180;

export function alea(graine) {
  let a = graine >>> 0;
  const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = () => { let x = 0; while (x === 0) x = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * u()); };
  return { u, g };
}

/** Parcours de référence : boucle en ville fictive (rues à angle droit, un virage arrondi, un aller-retour). */
export function parcoursReference(origine = { lat: 45.53, lon: -73.6 }) {
  // Sommets en mètres (est, nord).
  const s = [[0, 0], [800, 0], [800, 400], [1200, 400], [1200, 1000], [600, 1000], [600, 1400], [0, 1400], [0, 0]];
  // Virage arrondi entre deux rues (quart de cercle de 40 m) : on densifie le dernier coin.
  const pts = [];
  for (let i = 0; i < s.length - 1; i++) {
    const [a, b] = [s[i], s[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  pts.push(s[s.length - 1]);
  const cos = Math.cos(origine.lat * RAD);
  return pts.map(([e, n]) => ({ lat: origine.lat + n / (R * RAD), lon: origine.lon + e / (R * RAD * cos) }));
}

function longueur(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += distanceM(pts[i - 1], pts[i]); return d; }

/** Position à la distance `d` le long du parcours (interpolation linéaire). */
function positionA(pts, cum, d) {
  let i = 1; while (i < pts.length - 1 && cum[i] < d) i++;
  const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return { lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * f, lon: pts[i - 1].lon + (pts[i].lon - pts[i - 1].lon) * f };
}

function decaler(p, e, n) {
  return { lat: p.lat + n / (R * RAD), lon: p.lon + e / (R * RAD * Math.cos(p.lat * RAD)) };
}

/**
 * Génère les positions bruitées d'une sortie sur le parcours.
 * options : vitesse (m/s), tours, sigmaBlanc (m), sigmaLent (m, erreur corrélée ~30 s), arrets [{aM, dureeS}],
 * tunnels [{aM, dureeS}] (aucune position), sauts [{aS, ecartM, n}] (positions aberrantes), precisionAnnoncee.
 * Renvoie { positions, vraieDistanceM, distanceMesurableM, debut, fin }.
 */
export function simuler({ sport: _sport, graine = 1, vitesse = 3, tours = 1, sigmaBlanc = 2.5, sigmaLent = 3, arrets = [], tunnels = [], sauts = [], doppler = false, debut = Date.UTC(2026, 10, 30, 13) } = {}) {
  const { g, u } = alea(graine);
  const pts = parcoursReference();
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distanceM(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1];
  const total = L * tours;
  const positions = [];
  const plagesArret = [];
  let d = 0, t = debut, s = 0, bE = 0, bN = 0, enArret = null, enTunnel = null, horsMesure = 0;
  const alpha = Math.exp(-1 / 30);
  const arretsRestants = arrets.map((a) => ({ ...a })), tunnelsRestants = tunnels.map((x) => ({ ...x }));
  while (d < total) {
    s++; t += 1000;
    if (!enArret) { const a = arretsRestants.find((x) => !x.fait && d >= x.aM); if (a) { a.fait = true; enArret = { fin: s + a.dureeS }; plagesArret.push([t, t + a.dureeS * 1000]); } }
    if (enArret && s >= enArret.fin) enArret = null;
    const v = enArret ? 0 : vitesse * (1 + 0.05 * g());
    if (!enArret) d = Math.min(total, d + v);
    if (!enTunnel) { const x = tunnelsRestants.find((y) => !y.fait && d >= y.aM); if (x) { x.fait = true; enTunnel = { fin: s + x.dureeS, dDebut: d }; } }
    if (enTunnel && s >= enTunnel.fin) { horsMesure += d - enTunnel.dDebut; enTunnel = null; }
    bE = alpha * bE + Math.sqrt(1 - alpha * alpha) * sigmaLent * g();
    bN = alpha * bN + Math.sqrt(1 - alpha * alpha) * sigmaLent * g();
    if (enTunnel) continue;
    const vrai = positionA(pts, cum, d % L === 0 && d > 0 ? L : d % L);
    let p = decaler(vrai, bE + sigmaBlanc * g(), bN + sigmaBlanc * g());
    let acc = Math.max(3, Math.hypot(sigmaBlanc, sigmaLent) * 1.5 * (0.8 + 0.4 * u()));
    const saut = sauts.find((x) => s >= x.aS && s < x.aS + (x.n || 1));
    if (saut) { const ang = u() * 2 * Math.PI; p = decaler(p, saut.ecartM * Math.cos(ang), saut.ecartM * Math.sin(ang)); acc = 8; }
    const pos = { t, lat: p.lat, lon: p.lon, acc: Math.round(acc * 10) / 10 };
    if (doppler) pos.vit = Math.max(0, v + 0.25 * g());
    positions.push(pos);
  }
  return { positions, vraieDistanceM: total, distanceMesurableM: total - horsMesure, debut, fin: t, plagesArret };
}

/** Rejoue des positions dans le moteur. */
export function rejouer(sim, { sport = 'course', filtre = false, autoPause = false } = {}) {
  const tr = T.creerTrace(sport, sim.debut, { filtre, autoPause });
  for (const p of sim.positions) T.ajouterPosition(tr, p);
  T.terminer(tr, sim.fin);
  return { tr, resume: T.resumer(tr) };
}

// Bruit « réaliste » : erreur lente (corrélée sur ~30 s) dominante et petit bruit blanc, comme un
// récepteur de téléphone filtré ; « extrême » : bruit blanc fort, pire cas pour la distance.
export const SCENARIOS = {
  'ciel dégagé (0,8 m blanc + 3 m lent)': { graine: 11, sigmaBlanc: 0.8, sigmaLent: 3 },
  'ville (2 m blanc + 6 m lent)': { graine: 12, sigmaBlanc: 2, sigmaLent: 6 },
  'bruit extrême (5 m blanc + 5 m lent)': { graine: 13, sigmaBlanc: 5, sigmaLent: 5 },
  'feux rouges (3 arrêts de 60 s)': { graine: 14, sigmaBlanc: 0.8, sigmaLent: 3, arrets: [{ aM: 700, dureeS: 60 }, { aM: 1900, dureeS: 60 }, { aM: 3100, dureeS: 60 }] },
  'tunnel (45 s sans position)': { graine: 15, sigmaBlanc: 0.8, sigmaLent: 3, tunnels: [{ aM: 2000, dureeS: 45 }] },
  'sauts (6 positions aberrantes de 35 à 150 m)': { graine: 16, sigmaBlanc: 0.8, sigmaLent: 3, sauts: [{ aS: 200, ecartM: 40 }, { aS: 500, ecartM: 60, n: 2 }, { aS: 900, ecartM: 150 }, { aS: 1300, ecartM: 35, n: 2 }] },
  'tout ensemble (ville, 2 arrêts, tunnel, sauts)': { graine: 17, sigmaBlanc: 2, sigmaLent: 6, arrets: [{ aM: 1000, dureeS: 90 }, { aM: 2500, dureeS: 60 }], tunnels: [{ aM: 3500, dureeS: 40 }], sauts: [{ aS: 300, ecartM: 50 }, { aS: 800, ecartM: 120, n: 2 }] },
  'tout ensemble + vitesse Doppler de l’appareil': { graine: 17, sigmaBlanc: 2, sigmaLent: 6, doppler: true, arrets: [{ aM: 1000, dureeS: 90 }, { aM: 2500, dureeS: 60 }], tunnels: [{ aM: 3500, dureeS: 40 }], sauts: [{ aS: 300, ecartM: 50 }, { aS: 800, ecartM: 120, n: 2 }] },
  'vélo 8 m/s, ciel dégagé': { graine: 18, sigmaBlanc: 0.8, sigmaLent: 3, vitesse: 8, tours: 2, sport: 'velo' },
};

/** Distance ajoutée pendant les arrêts (dérive à l'arrêt), en mètres. */
export function deriveArret(tr, plages) {
  let d = 0;
  for (const seg of tr.segments) for (let i = 1; i < seg.length; i++) {
    if (plages.some(([a, b]) => seg[i].t > a + 1000 && seg[i].t <= b)) d += distanceM(seg[i - 1], seg[i]);
  }
  return d;
}

export { longueur };
