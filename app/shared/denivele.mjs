// Plan de course sur un parcours enregistré : profil d'altitude et ajustement des temps de passage
// à la pente. Pur et déterministe.
//
// Règle d'estimation RUNAX (simple, volontairement prudente, pas une mesure de la foulée de la personne) :
//  - montée : environ +3,5 % de temps par point de pente ;
//  - descente : environ −1,8 % par point de pente, gain plafonné à 10 %, puis réduit au-delà de 10 %
//    de descente (descente raide : on freine) et nul à partir de 20 %.
// Les modèles fondés sur le seul coût énergétique surestiment nettement le gain en descente ;
// d'où ces valeurs modestes. Le temps final reste celui que la personne a choisi : seule sa
// répartition change.

import { distanceM } from './geo.mjs';

export const MONTEE_PAR_POINT = 0.035;
export const DESCENTE_PAR_POINT = 0.018;
export const GAIN_DESCENTE_MAX = 0.10;
export const SEUIL_DENIVELE_M = 3; // montée ou descente comptée par pas d'au moins 3 m
export const PENTE_BORNE = 25; // % : au-delà, altitudes jugées aberrantes (escaliers, saut de données)
export const MENTION_PENTE = 'Passages ajustés à la pente : estimation RUNAX par une règle simple (environ +3,5 % de temps par point de pente en montée, −1,8 % en descente, gain plafonné à 10 %), pas une mesure de ta foulée. Le temps final reste celui que tu as choisi.';

/** Coefficient de temps pour une pente en % (1 = plat ; 1,07 = 7 % plus lent). */
export function facteurPente(pct) {
  const p = Math.max(-PENTE_BORNE, Math.min(PENTE_BORNE, Number(pct) || 0));
  if (p >= 0) return 1 + MONTEE_PAR_POINT * p;
  const d = -p;
  let gain = Math.min(GAIN_DESCENTE_MAX, DESCENTE_PAR_POINT * d);
  if (d > 10) gain = Math.max(0, GAIN_DESCENTE_MAX * (20 - d) / 10);
  return 1 - gain;
}

/**
 * Profil d'altitude d'un parcours {segments} : points {d, alt} lissés (moyenne glissante sur `lissageM`,
 * contre le bruit des altitudes GPS), montée et descente cumulées. null si les altitudes manquent
 * (parcours dessiné, GPX sans <ele>) ou si le parcours est trop court.
 */
export function profilAltitude(parcours, { lissageM = 60 } = {}) {
  const bruts = [];
  let d = 0, prec = null, avec = 0;
  for (const s of parcours?.segments || []) {
    for (const q of s) {
      const p = { lat: Number(q.lat ?? q[0]), lon: Number(q.lon ?? q[1]), alt: q.alt == null ? NaN : Number(q.alt) };
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
      if (prec) d += distanceM(prec, p);
      if (Number.isFinite(p.alt)) avec++;
      bruts.push({ d, alt: Number.isFinite(p.alt) ? p.alt : null });
      prec = p;
    }
  }
  if (bruts.length < 2 || d < 500 || avec < 0.8 * bruts.length) return null;
  // Altitudes manquantes : interpolées entre les voisines connues.
  const n = bruts.length, avant = new Array(n), apres = new Array(n);
  for (let i = 0, k = -1; i < n; i++) { if (bruts[i].alt != null) k = i; avant[i] = k; }
  for (let i = n - 1, k = -1; i >= 0; i--) { if (bruts[i].alt != null) k = i; apres[i] = k; }
  for (let i = 0; i < n; i++) {
    if (bruts[i].alt != null) continue;
    const a = avant[i], b = apres[i];
    if (a < 0) bruts[i].alt = bruts[b].alt;
    else if (b < 0) bruts[i].alt = bruts[a].alt;
    else bruts[i].alt = bruts[a].alt + ((bruts[b].alt - bruts[a].alt) * (bruts[i].d - bruts[a].d)) / ((bruts[b].d - bruts[a].d) || 1);
  }
  // Moyenne glissante sur ±lissageM/2 (deux pointeurs).
  const demi = lissageM / 2, points = [];
  let g = 0, h = 0, somme = 0;
  for (let i = 0; i < bruts.length; i++) {
    while (h < bruts.length && bruts[h].d <= bruts[i].d + demi) somme += bruts[h++].alt;
    while (bruts[g].d < bruts[i].d - demi) somme -= bruts[g++].alt;
    points.push({ d: Math.round(bruts[i].d * 10) / 10, alt: Math.round((somme / (h - g)) * 10) / 10 });
  }
  // Montée et descente cumulées d'un sommet (ou creux) confirmé au suivant : un changement de sens n'est
  // retenu qu'au-delà de 3 m, les petites oscillations restantes ne s'additionnent pas.
  let montee = 0, descente = 0, ref = points[0].alt, ext = ref, sens = 0;
  for (const { alt } of points) {
    if (sens === 0) {
      if (alt - ref >= SEUIL_DENIVELE_M) { sens = 1; ext = alt; } else if (ref - alt >= SEUIL_DENIVELE_M) { sens = -1; ext = alt; }
    } else if (sens === 1) {
      if (alt > ext) ext = alt;
      else if (ext - alt >= SEUIL_DENIVELE_M) { montee += ext - ref; ref = ext; sens = -1; ext = alt; }
    } else if (alt < ext) ext = alt;
    else if (alt - ext >= SEUIL_DENIVELE_M) { descente += ref - ext; ref = ext; sens = 1; ext = alt; }
  }
  if (sens === 1) montee += ext - ref;
  if (sens === -1) descente += ref - ext;
  const alts = points.map((p) => p.alt);
  return {
    longueurM: Math.round(d), points,
    monteeM: Math.round(montee), descenteM: Math.round(descente),
    altMinM: Math.round(Math.min(...alts)), altMaxM: Math.round(Math.max(...alts)),
  };
}

/** Altitude (lissée) à la distance `d` du parcours, interpolée. */
export function altitudeA(profil, d) {
  const pts = profil.points;
  if (d <= 0) return pts[0].alt;
  if (d >= pts[pts.length - 1].d) return pts[pts.length - 1].alt;
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].d <= d) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi];
  return a.alt + ((b.alt - a.alt) * (d - a.d)) / ((b.d - a.d) || 1);
}

/**
 * Morceaux de pente au format des stratégies : [[fin (part du parcours, 0 à 1), coefficient de temps]].
 * Morceaux d'environ `pieceM` mètres (au plus 500 morceaux).
 */
export function morceauxPente(profil, { pieceM = 100 } = {}) {
  if (!profil) return null;
  const L = profil.longueurM;
  const n = Math.max(1, Math.min(500, Math.round(L / pieceM)));
  const out = [];
  for (let k = 1; k <= n; k++) {
    const a = ((k - 1) / n) * L, b = (k / n) * L;
    const pente = ((altitudeA(profil, b) - altitudeA(profil, a)) / (b - a)) * 100;
    out.push([k === n ? 1 : Math.round((k / n) * 1e6) / 1e6, Math.round(facteurPente(pente) * 1e4) / 1e4]);
  }
  return out;
}

/** Morceaux de pente acceptables (reçus d'un écran ou d'un stockage) : sinon null. */
export function validerPente(pente) {
  if (!Array.isArray(pente) || !pente.length || pente.length > 500) return null;
  let prec = 0;
  for (const m of pente) {
    if (!Array.isArray(m) || m.length !== 2) return null;
    const [fin, c] = m.map(Number);
    if (!(fin > prec && fin <= 1) || !(c >= 0.5 && c <= 2)) return null;
    prec = fin;
  }
  return prec === 1 ? pente.map(([f, c]) => [Number(f), Number(c)]) : null;
}

/**
 * Pente moyenne (%) de chaque passage d'un plan (distances de course), sur le parcours mis à l'échelle
 * de la distance de course (un parcours dessiné de 10,1 km pour un 10 km est étiré proportionnellement).
 */
export function pentesPassages(profil, distanceM, passages) {
  const k = profil.longueurM / distanceM;
  let prec = 0;
  return passages.map((p) => {
    const a = prec * k, b = p.distanceM * k;
    prec = p.distanceM;
    const montee = altitudeA(profil, b) - altitudeA(profil, a);
    // « + 0 » : jamais de −0 affiché.
    return { n: p.n, penteMoyPct: Math.round(((montee / (b - a || 1)) * 100) * 10) / 10 + 0, deniveleM: Math.round(montee) + 0 };
  });
}

/** Écart relatif entre la longueur du parcours et la distance de course (0,03 = 3 %). */
export const ecartLongueur = (profil, distanceM) => Math.abs(profil.longueurM - distanceM) / distanceM;
