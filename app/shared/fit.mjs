// Lecture des fichiers .FIT (format binaire des montres Garmin, COROS, Polar, Suunto, Wahoo…).
// Seuls les messages utiles sont lus : « record » (instant, position, altitude) et « session » (sport).
// Le résultat a la même forme que lireGpx : { nom, sport, segments: [[{ t, lat, lon, alt }]] }.
// Une pause de plus de 2 minutes sans position ouvre un nouveau segment.

import { coordonneeValide } from './geo.mjs';

const MAX_OCTETS = 15 * 1024 * 1024;
const EPOQUE_FIT = 631065600; // 31 décembre 1989, en secondes Unix
const SEMI = 180 / 2 ** 31;
const MESSAGES = { record: 20, session: 18, sport: 12 };
// Sports FIT → sports RUNAX (les autres sont refusés à l'import GPS).
const SPORTS_FIT = { 1: 'course', 2: 'velo', 11: 'marche', 17: 'randonnee' };
const SOUS_SPORTS_TRAIL = new Set([3]); // running / trail

function lireValeur(dv, pos, taille, type, petit) {
  const base = type & 0x1f;
  switch (base) {
    case 0x00: case 0x02: case 0x0a: case 0x0d: return taille === 1 ? dv.getUint8(pos) : null; // enum, uint8, uint8z, byte
    case 0x01: return dv.getInt8(pos);
    case 0x03: return taille >= 2 ? dv.getInt16(pos, petit) : null;
    case 0x04: case 0x0b: return taille >= 2 ? dv.getUint16(pos, petit) : null;
    case 0x05: return taille >= 4 ? dv.getInt32(pos, petit) : null;
    case 0x06: case 0x0c: return taille >= 4 ? dv.getUint32(pos, petit) : null;
    default: return null;
  }
}
const invalide = (v, type) => {
  const base = type & 0x1f;
  return v === null || (base === 0x05 && v === 0x7fffffff) || ((base === 0x06) && v === 0xffffffff) || (base === 0x04 && v === 0xffff) || (base === 0x02 && v === 0xff) || (base === 0x00 && v === 0xff);
};

export function lireFit(octets) {
  const u8 = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  if (u8.length > MAX_OCTETS) throw new Error('Fichier trop volumineux (15 Mo au plus).');
  if (u8.length < 14) throw new Error('Ce fichier n’est pas un fichier FIT.');
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const tailleEntete = u8[0];
  if ((tailleEntete !== 12 && tailleEntete !== 14) || String.fromCharCode(u8[8], u8[9], u8[10], u8[11]) !== '.FIT') throw new Error('Ce fichier n’est pas un fichier FIT.');
  const fin = tailleEntete + dv.getUint32(4, true);
  if (fin > u8.length) throw new Error('Fichier FIT tronqué : exporte-le à nouveau depuis la montre ou l’application.');
  const defs = new Map();
  const points = [];
  let sport = null, sousSport = null, dernierHorodatage = null;
  let pos = tailleEntete;
  while (pos < fin) {
    const entete = u8[pos++];
    if (entete & 0x80) {
      // En-tête d'horodatage compressé : décalage de 5 bits par rapport au dernier horodatage.
      const local = (entete >> 5) & 0x03, decal = entete & 0x1f;
      const def = defs.get(local);
      if (!def) throw new Error('Fichier FIT illisible (définition manquante).');
      if (dernierHorodatage !== null) {
        let t = (dernierHorodatage & ~0x1f) + decal;
        if (decal < (dernierHorodatage & 0x1f)) t += 0x20;
        dernierHorodatage = t;
      }
      pos = lireDonnees(def, pos, dernierHorodatage);
      continue;
    }
    const local = entete & 0x0f;
    if (entete & 0x40) {
      // Message de définition.
      const petit = u8[pos + 1] === 0;
      const global = dv.getUint16(pos + 2, petit);
      const n = u8[pos + 4];
      pos += 5;
      const champs = [];
      for (let i = 0; i < n; i++) { champs.push({ num: u8[pos], taille: u8[pos + 1], type: u8[pos + 2] }); pos += 3; }
      let dev = 0;
      if (entete & 0x20) { const nd = u8[pos++]; for (let i = 0; i < nd; i++) { dev += u8[pos + 1]; pos += 3; } }
      defs.set(local, { global, petit, champs, dev });
    } else {
      const def = defs.get(local);
      if (!def) throw new Error('Fichier FIT illisible (définition manquante).');
      pos = lireDonnees(def, pos, null);
    }
  }

  function lireDonnees(def, p, horodatageCompresse) {
    const v = {};
    for (const c of def.champs) {
      if (p + c.taille > u8.length) throw new Error('Fichier FIT tronqué.');
      const x = lireValeur(dv, p, c.taille, c.type, def.petit);
      if (!invalide(x, c.type)) v[c.num] = x;
      p += c.taille;
    }
    p += def.dev;
    if (def.global === MESSAGES.record) {
      if (v[253] !== undefined) dernierHorodatage = v[253];
      const t = v[253] ?? horodatageCompresse;
      if (t != null && v[0] !== undefined && v[1] !== undefined) {
        const lat = v[0] * SEMI, lon = v[1] * SEMI;
        if (coordonneeValide(lat, lon)) {
          const pt = { t: (t + EPOQUE_FIT) * 1000, lat: +lat.toFixed(7), lon: +lon.toFixed(7) };
          const alt = v[78] !== undefined ? v[78] / 5 - 500 : v[2] !== undefined ? v[2] / 5 - 500 : undefined;
          if (Number.isFinite(alt)) pt.alt = Math.round(alt * 10) / 10;
          points.push(pt);
        }
      }
    } else if (def.global === MESSAGES.session || def.global === MESSAGES.sport) {
      if (v[5] !== undefined && sport === null) sport = v[5];
      if (v[6] !== undefined && sousSport === null) sousSport = v[6];
    } else if (v[253] !== undefined) dernierHorodatage = v[253];
    return p;
  }

  if (points.length > 60000) throw new Error('Trace trop longue (60 000 points au plus).');
  if (points.length < 2) throw new Error('Aucune position GPS dans ce fichier (séance d’intérieur ou montre sans GPS ?).');
  points.sort((a, b) => a.t - b.t);
  const segments = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    if (points[i].t - points[i - 1].t > 120000) segments.push([]);
    segments[segments.length - 1].push(points[i]);
  }
  const sportRunax = sport === 1 && SOUS_SPORTS_TRAIL.has(sousSport) ? 'trail' : SPORTS_FIT[sport] || null;
  return { nom: null, sport: sportRunax, segments };
}

/** Écrit un petit fichier FIT (records + session), pour les essais : jamais utilisé par l'application. */
export function ecrireFitEssai({ points, sport = 1, sousSport = 0, compresser = false }) {
  const morceaux = [];
  const def = (local, global, champs) => {
    const b = new Uint8Array(6 + champs.length * 3);
    b[0] = 0x40 | local; b[1] = 0; b[2] = 0; b[3] = global & 0xff; b[4] = global >> 8; b[5] = champs.length;
    champs.forEach(([num, taille, type], i) => { b[6 + i * 3] = num; b[7 + i * 3] = taille; b[8 + i * 3] = type; });
    morceaux.push(b);
  };
  const donnees = (entete, valeurs) => {
    const b = new Uint8Array(1 + valeurs.reduce((s, [t]) => s + t, 0));
    const dv = new DataView(b.buffer);
    b[0] = entete;
    let p = 1;
    for (const [taille, val, signe] of valeurs) {
      if (taille === 4) signe ? dv.setInt32(p, val, true) : dv.setUint32(p, val, true);
      else if (taille === 2) dv.setUint16(p, val, true); else dv.setUint8(p, val);
      p += taille;
    }
    morceaux.push(b);
  };
  def(0, 18, [[5, 1, 0x00], [6, 1, 0x00]]);
  donnees(0, [[1, sport], [1, sousSport]]);
  def(1, 20, [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [2, 2, 0x84]]);
  def(2, 20, [[0, 4, 0x85], [1, 4, 0x85], [2, 2, 0x84]]);
  points.forEach((p, i) => {
    const ts = Math.round(p.t / 1000) - EPOQUE_FIT;
    const lat = Math.round(p.lat / SEMI), lon = Math.round(p.lon / SEMI), alt = Math.round(((p.alt ?? 30) + 500) * 5);
    if (compresser && i > 0 && ts - (Math.round(points[i - 1].t / 1000) - EPOQUE_FIT) < 31) donnees(0x80 | (2 << 5) | (ts & 0x1f), [[4, lat, true], [4, lon, true], [2, alt]]);
    else donnees(1, [[4, ts], [4, lat, true], [4, lon, true], [2, alt]]);
  });
  const corps = morceaux.reduce((s, m) => s + m.length, 0);
  const entete = new Uint8Array(14);
  const dv = new DataView(entete.buffer);
  entete[0] = 14; entete[1] = 0x20; dv.setUint16(2, 2132, true); dv.setUint32(4, corps, true);
  entete.set([0x2e, 0x46, 0x49, 0x54], 8);
  const tout = new Uint8Array(14 + corps + 2);
  tout.set(entete, 0);
  let p = 14;
  for (const m of morceaux) { tout.set(m, p); p += m.length; }
  return tout;
}
