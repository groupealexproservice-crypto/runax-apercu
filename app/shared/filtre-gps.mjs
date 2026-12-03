// Filtre de position GPS (filtre de Kalman à vitesse constante, un par axe, en mètres locaux).
// Pur, déterministe et sérialisable en JSON : son état est sauvegardé avec la sortie en cours
// et survit à une fermeture de l'application.
//
// Rôle :
//  - lisser le bruit des positions (quelques mètres d'un point à l'autre) qui gonfle la distance ;
//  - écarter les positions aberrantes « plausibles » (réflexions sur les immeubles) que le test
//    de vitesse maximale laisse passer, grâce à une porte statistique sur l'innovation ;
//  - estimer une vitesse lissée (allure instantanée, détection d'arrêt).
// Le filtre ne crée jamais de position : il corrige une position reçue, ou il la refuse.

const R_TERRE = 6371008.8;
const RAD = Math.PI / 180;

/** Seuil de la porte (distance de Mahalanobis au carré, 2 degrés de liberté, ≈ 99,99 %). */
export const PORTE_D2 = 18.4;
/** Après ce nombre de refus consécutifs, le filtre repart de la mesure (vrai changement). */
export const REFUS_AVANT_REPRISE = 3;

/** Accélération typique (m/s²) par sport : bruit du modèle. */
// Valeurs réglées sur traces simulées (scripts/mesurer-precision-gps.mjs), à confirmer sur le terrain.
const ACCELERATION = { course: 0.5, trail: 0.5, piste: 0.5, marche: 0.4, randonnee: 0.4, velo: 1.2 };

export function creerFiltre(sportId) {
  return { q: (ACCELERATION[sportId] || 0.5) ** 2, origine: null, x: null, y: null, t: null, refus: 0 };
}

function projeter(f, lat, lon) {
  const o = f.origine;
  return { e: (lon - o.lon) * RAD * R_TERRE * o.cos, n: (lat - o.lat) * RAD * R_TERRE };
}

function deprojeter(f, e, n) {
  const o = f.origine;
  return { lat: o.lat + n / (R_TERRE * RAD), lon: o.lon + e / (R_TERRE * RAD * o.cos) };
}

const axe = (p) => ({ p, v: 0, P: [[0, 0], [0, 100]] });

function predire(a, dt, q) {
  const [[p00, p01], [p10, p11]] = a.P;
  a.p += a.v * dt;
  const dt2 = dt * dt, dt3 = dt2 * dt, dt4 = dt3 * dt;
  a.P = [
    [p00 + dt * (p10 + p01) + dt2 * p11 + q * dt4 / 4, p01 + dt * p11 + q * dt3 / 2],
    [p10 + dt * p11 + q * dt3 / 2, p11 + q * dt2],
  ];
}

function corriger(a, z, r2) {
  const [[p00, p01], [p10, p11]] = a.P;
  const s = p00 + r2;
  const k0 = p00 / s, k1 = p10 / s;
  const y = z - a.p;
  a.p += k0 * y;
  a.v += k1 * y;
  a.P = [[(1 - k0) * p00, (1 - k0) * p01], [p10 - k1 * p00, p11 - k1 * p01]];
}

/** Écart-type (m) par axe déduit de la précision annoncée par l'appareil (rayon à environ 68 %). */
export function ecartType(acc) {
  return Math.max(3, Number(acc) || 0) / 1.5;
}

/** Remet le filtre à zéro sur une mesure (début, nouveau segment, reprise). */
export function reinitialiser(f, pos) {
  if (!f.origine) f.origine = { lat: pos.lat, lon: pos.lon, cos: Math.cos(pos.lat * RAD) };
  const { e, n } = projeter(f, pos.lat, pos.lon);
  f.x = axe(e); f.y = axe(n);
  const s2 = ecartType(pos.acc) ** 2;
  f.x.P[0][0] = s2; f.y.P[0][0] = s2;
  f.t = pos.t; f.refus = 0;
  return { lat: pos.lat, lon: pos.lon };
}

/**
 * Passe une position {t, lat, lon, acc} dans le filtre.
 * Renvoie { etat: 'init' | 'ok' | 'refus' | 'reprise', lat, lon, vitesse } ; lat/lon sont la position corrigée.
 */
export function filtrer(f, pos) {
  if (!f.x || f.t == null || pos.t <= f.t) {
    const c = reinitialiser(f, pos);
    return { etat: 'init', ...c, vitesse: 0 };
  }
  const dt = Math.min(30, (pos.t - f.t) / 1000);
  const x = { ...f.x, P: f.x.P.map((l) => l.slice()) };
  const y = { ...f.y, P: f.y.P.map((l) => l.slice()) };
  predire(x, dt, f.q); predire(y, dt, f.q);
  const { e, n } = projeter(f, pos.lat, pos.lon);
  const r2 = ecartType(pos.acc) ** 2;
  const d2 = (e - x.p) ** 2 / (x.P[0][0] + r2) + (n - y.p) ** 2 / (y.P[0][0] + r2);
  if (d2 > PORTE_D2) {
    f.refus++;
    if (f.refus < REFUS_AVANT_REPRISE) return { etat: 'refus', vitesse: vitesse(f) };
    const c = reinitialiser(f, pos);
    return { etat: 'reprise', ...c, vitesse: 0 };
  }
  corriger(x, e, r2); corriger(y, n, r2);
  f.x = x; f.y = y; f.t = pos.t; f.refus = 0;
  return { etat: 'ok', ...deprojeter(f, x.p, y.p), vitesse: vitesse(f) };
}

/** Vitesse lissée (m/s) estimée par le filtre. */
export function vitesse(f) {
  return f.x ? Math.hypot(f.x.v, f.y.v) : 0;
}
