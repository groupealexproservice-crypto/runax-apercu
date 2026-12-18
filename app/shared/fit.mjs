// Lecture et écriture de fichiers FIT (format binaire des montres Garmin, Coros, Polar, Suunto, Wahoo…).
// Sans dépendance : seul le sous-ensemble utile à BENEX ATHLETIC est décodé (positions, temps, altitude,
// fréquence cardiaque, cadence, distance, vitesse, événements de chrono, sport). Les autres messages
// et les champs « développeur » sont lus puis ignorés. Le CRC est vérifié quand il est présent.
// Référence publique du format : FIT SDK de Garmin (developer.garmin.com/fit/protocol/).

export const MAX_OCTETS_FIT = 16 * 1024 * 1024;
const EPOQUE_FIT = 631065600; // 1989-12-31T00:00:00Z en secondes Unix
const SEMI = 180 / 2 ** 31;

const TABLE_CRC = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
export function crcFit(octets, debut = 0, fin = octets.length, crc = 0) {
  for (let i = debut; i < fin; i++) {
    const b = octets[i];
    let t = TABLE_CRC[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ TABLE_CRC[b & 0xF];
    t = TABLE_CRC[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ TABLE_CRC[(b >> 4) & 0xF];
  }
  return crc;
}

// Types de base : taille, lecture, valeur « invalide ».
const TYPES = {
  0x00: [1, 'u8', 0xFF], 0x01: [1, 's8', 0x7F], 0x02: [1, 'u8', 0xFF], 0x83: [2, 's16', 0x7FFF], 0x84: [2, 'u16', 0xFFFF],
  0x85: [4, 's32', 0x7FFFFFFF], 0x86: [4, 'u32', 0xFFFFFFFF], 0x07: [1, 'str', null], 0x88: [4, 'f32', null], 0x89: [8, 'f64', null],
  0x0A: [1, 'u8', 0], 0x8B: [2, 'u16', 0], 0x8C: [4, 'u32', 0], 0x0D: [1, 'u8', 0xFF], 0x8E: [8, 's64', null], 0x8F: [8, 'u64', null], 0x90: [8, 'u64', 0n],
};

function lireValeur(dv, pos, taille, type, le) {
  const t = TYPES[type];
  if (!t || t[1] === 'str' || taille !== t[0]) return undefined; // tableaux, chaînes : ignorés
  let v;
  switch (t[1]) {
    case 'u8': v = dv.getUint8(pos); break;
    case 's8': v = dv.getInt8(pos); break;
    case 'u16': v = dv.getUint16(pos, le); break;
    case 's16': v = dv.getInt16(pos, le); break;
    case 'u32': v = dv.getUint32(pos, le); break;
    case 's32': v = dv.getInt32(pos, le); break;
    case 'f32': v = dv.getFloat32(pos, le); return Number.isFinite(v) ? v : undefined;
    case 'f64': v = dv.getFloat64(pos, le); return Number.isFinite(v) ? v : undefined;
    default: return undefined;
  }
  return v === t[2] ? undefined : v;
}

// Messages et champs utiles : numéro global → { numéro de champ : nom }.
const MESSAGES = {
  0: { nom: 'fichier', champs: { 0: 'type', 1: 'fabricant', 2: 'produit', 4: 'cree' } },
  18: { nom: 'session', champs: { 253: 'ts', 2: 'debut', 5: 'sport', 6: 'sousSport', 7: 'ecoule', 8: 'chrono', 9: 'distance' } },
  19: { nom: 'tour', champs: { 253: 'ts', 2: 'debut', 7: 'ecoule', 8: 'chrono', 9: 'distance' } },
  20: { nom: 'point', champs: { 253: 'ts', 0: 'lat', 1: 'lon', 2: 'alt', 3: 'fc', 4: 'cadence', 5: 'distance', 6: 'vitesse', 73: 'vitesseE', 78: 'altE' } },
  21: { nom: 'evenement', champs: { 253: 'ts', 0: 'evenement', 1: 'type' } },
};

/** Vrai si les octets commencent comme un fichier FIT. */
export function estFit(octets) {
  return octets?.length >= 12 && octets[8] === 0x2E && octets[9] === 0x46 && octets[10] === 0x49 && octets[11] === 0x54;
}

/**
 * Décode un fichier FIT (Uint8Array). Renvoie { fabricant, produit, sport, sousSport, points, evenements, tours, sessions }.
 * points : [{ t (ms), lat?, lon?, alt?, fc?, cadence?, distance?, vitesse? }]. Lève une erreur lisible si le fichier est inexploitable.
 */
export function lireFit(entree) {
  const o = entree instanceof Uint8Array ? entree : new Uint8Array(entree);
  if (o.length > MAX_OCTETS_FIT) throw new Error('Fichier FIT trop volumineux (16 Mo au plus).');
  if (!estFit(o)) throw new Error('Ce fichier n’est pas un fichier FIT.');
  const dv = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const res = { fabricant: null, produit: null, sport: null, sousSport: null, points: [], evenements: [], tours: [], sessions: [] };
  let debutFichier = 0;
  while (debutFichier + 12 <= o.length && estFit(o.subarray(debutFichier))) { // fichiers FIT enchaînés
    const tailleEntete = o[debutFichier];
    const tailleDonnees = dv.getUint32(debutFichier + 4, true);
    if (tailleEntete < 12 || debutFichier + tailleEntete + tailleDonnees > o.length) throw new Error('Fichier FIT tronqué ou abîmé.');
    const fin = debutFichier + tailleEntete + tailleDonnees;
    if (fin + 2 <= o.length) {
      const attendu = dv.getUint16(fin, true);
      if (attendu !== 0 && crcFit(o, debutFichier, fin) !== attendu) throw new Error('Fichier FIT abîmé (somme de contrôle incorrecte).');
    }
    const defs = new Map();
    let pos = debutFichier + tailleEntete, dernierTs = null, n = 0;
    while (pos < fin) {
      if (++n > 2_000_000) throw new Error('Fichier FIT trop long.');
      const entete = o[pos++];
      let local, tsCompresse = null;
      if (entete & 0x80) {
        local = (entete >> 5) & 0x03;
        const decalage = entete & 0x1F;
        if (dernierTs == null) throw new Error('Fichier FIT abîmé (horodatage compressé sans référence).');
        let ts = (dernierTs & ~0x1F) + decalage;
        if (decalage < (dernierTs & 0x1F)) ts += 0x20;
        tsCompresse = ts; dernierTs = ts;
      } else if (entete & 0x40) {
        // Message de définition.
        local = entete & 0x0F;
        if (pos + 5 > fin) throw new Error('Fichier FIT tronqué.');
        const le = o[pos + 1] === 0;
        const global = le ? dv.getUint16(pos + 2, true) : dv.getUint16(pos + 2, false);
        const nb = o[pos + 4];
        pos += 5;
        const champs = [];
        for (let i = 0; i < nb; i++) { champs.push([o[pos], o[pos + 1], o[pos + 2]]); pos += 3; }
        let dev = 0;
        if (entete & 0x20) { const nd = o[pos++]; for (let i = 0; i < nd; i++) { dev += o[pos + 1]; pos += 3; } }
        if (pos > fin) throw new Error('Fichier FIT tronqué.');
        defs.set(local, { le, global, champs, dev, taille: champs.reduce((s, c) => s + c[1], 0) + dev });
        continue;
      } else local = entete & 0x0F;
      const d = defs.get(local);
      if (!d) throw new Error('Fichier FIT abîmé (message sans définition).');
      if (pos + d.taille > fin) throw new Error('Fichier FIT tronqué.');
      const m = MESSAGES[d.global];
      const v = {};
      let p = pos;
      for (const [num, taille, type] of d.champs) {
        if (m?.champs[num] || num === 253) {
          const x = lireValeur(dv, p, taille, type, d.le);
          if (x !== undefined) v[m?.champs[num] || 'ts'] = x;
        }
        p += taille;
      }
      pos += d.taille;
      if (v.ts !== undefined) dernierTs = v.ts;
      else if (tsCompresse != null) v.ts = tsCompresse;
      if (!m) continue;
      const tMs = v.ts !== undefined ? (v.ts + EPOQUE_FIT) * 1000 : undefined;
      if (m.nom === 'fichier') { res.fabricant ??= v.fabricant ?? null; res.produit ??= v.produit ?? null; }
      else if (m.nom === 'point' && tMs !== undefined) {
        const pt = { t: tMs };
        if (v.lat !== undefined && v.lon !== undefined) { pt.lat = v.lat * SEMI; pt.lon = v.lon * SEMI; }
        const alt = v.altE ?? v.alt;
        if (alt !== undefined) pt.alt = Math.round((alt / 5 - 500) * 10) / 10;
        if (v.fc !== undefined) pt.fc = v.fc;
        if (v.cadence !== undefined) pt.cadence = v.cadence;
        if (v.distance !== undefined) pt.distance = v.distance / 100;
        const vit = v.vitesseE ?? v.vitesse;
        if (vit !== undefined) pt.vitesse = vit / 1000;
        res.points.push(pt);
      } else if (m.nom === 'evenement' && tMs !== undefined && v.evenement === 0) {
        // Chrono : 0 = départ, 1 = arrêt, 4 = arrêt total.
        res.evenements.push({ t: tMs, type: v.type === 0 ? 'depart' : v.type === 1 || v.type === 4 ? 'arret' : 'autre' });
      } else if (m.nom === 'tour' && tMs !== undefined) {
        res.tours.push({ t: tMs, debut: v.debut !== undefined ? (v.debut + EPOQUE_FIT) * 1000 : null, chronoMs: v.chrono ?? null, distanceM: v.distance !== undefined ? v.distance / 100 : null });
      } else if (m.nom === 'session') {
        res.sport ??= v.sport ?? null; res.sousSport ??= v.sousSport ?? null;
        res.sessions.push({ sport: v.sport ?? null, sousSport: v.sousSport ?? null, distanceM: v.distance !== undefined ? v.distance / 100 : null, chronoMs: v.chrono ?? null, ecouleMs: v.ecoule ?? null });
      }
    }
    debutFichier = fin + 2;
  }
  if (!res.points.length) throw new Error('Aucun point d’enregistrement dans ce fichier FIT.');
  res.points.sort((a, b) => a.t - b.t);
  return res;
}

/** Sport FIT → sport BENEX ATHLETIC (null si inconnu : l'athlète choisit). */
export function sportDepuisFit(sport, sousSport) {
  if (sport === 1) return sousSport === 3 ? 'trail' : sousSport === 4 ? 'piste' : 'course';
  if (sport === 2) return 'velo';
  if (sport === 11) return 'marche';
  if (sport === 17) return 'randonnee';
  if (sport === 10 && sousSport === 20) return 'renforcement';
  return null;
}
const VERS_FIT = { course: [1, 0], trail: [1, 3], piste: [1, 4], velo: [2, 0], marche: [11, 0], randonnee: [17, 0], renforcement: [10, 20], mobilite: [10, 0] };

// --- Écriture ---------------------------------------------------------------------------
class Ecrivain {
  constructor() { this.morceaux = []; this.taille = 0; }
  octets(tab) { const b = Uint8Array.from(tab); this.morceaux.push(b); this.taille += b.length; }
  definir(local, global, champs) {
    const b = [0x40 | local, 0, 0, global & 0xFF, global >> 8, champs.length];
    for (const [num, taille, type] of champs) b.push(num, taille, type);
    this.octets(b);
  }
  donnees(local, champs, valeurs) {
    const total = 1 + champs.reduce((s, c) => s + c[1], 0);
    const buf = new Uint8Array(total), dv = new DataView(buf.buffer);
    buf[0] = local;
    let p = 1;
    champs.forEach(([, taille, type], i) => {
      const inv = TYPES[type][2];
      const v = valeurs[i] == null || !Number.isFinite(valeurs[i]) ? inv : Math.round(valeurs[i]);
      if (taille === 1) dv.setUint8(p, v & 0xFF);
      else if (taille === 2) (type === 0x83 ? dv.setInt16(p, v, true) : dv.setUint16(p, v, true));
      else (type === 0x85 ? dv.setInt32(p, v, true) : dv.setUint32(p, v >>> 0, true));
      p += taille;
    });
    this.morceaux.push(buf); this.taille += total;
  }
  fichier() {
    const entete = new Uint8Array(14), dv = new DataView(entete.buffer);
    entete[0] = 14; entete[1] = 0x20; dv.setUint16(2, 2132, true); dv.setUint32(4, this.taille, true);
    entete.set([0x2E, 0x46, 0x49, 0x54], 8);
    dv.setUint16(12, crcFit(entete, 0, 12), true);
    const out = new Uint8Array(14 + this.taille + 2);
    out.set(entete, 0);
    let p = 14;
    for (const m of this.morceaux) { out.set(m, p); p += m.length; }
    new DataView(out.buffer).setUint16(p, crcFit(out, 0, p), true);
    return out;
  }
}

const tsFit = (ms) => Math.round(ms / 1000) - EPOQUE_FIT;

/**
 * Écrit un fichier FIT d'activité à partir d'une trace BENEX ATHLETIC et de son résumé.
 * Contient : identification, départ/arrêts du chrono (pauses), points (position, altitude, FC), tour, session, activité.
 */
export function ecrireFit(trace, resume) {
  const w = new Ecrivain();
  const [sport, sousSport] = VERS_FIT[trace.sport] || [0, 0];
  w.definir(0, 0, [[0, 1, 0x00], [1, 2, 0x84], [2, 2, 0x84], [4, 4, 0x86]]);
  w.donnees(0, [[0, 1, 0x00], [1, 2, 0x84], [2, 2, 0x84], [4, 4, 0x86]], [4, 255, 0, tsFit(trace.debut)]); // 255 = fabricant « développement »
  const EV = [[253, 4, 0x86], [0, 1, 0x00], [1, 1, 0x00]];
  w.definir(1, 21, EV);
  const PT = [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [78, 4, 0x86], [3, 1, 0x02]];
  w.definir(2, 20, PT);
  const fc = trace.fc || [];
  let iFc = 0;
  const fcA = (t) => { while (iFc + 1 < fc.length && Math.abs(fc[iFc + 1][0] - t) <= Math.abs(fc[iFc][0] - t)) iFc++; return fc[iFc] && Math.abs(fc[iFc][0] - t) <= 5000 ? fc[iFc][1] : null; };
  const evenements = [{ t: trace.debut, type: 0 }];
  for (const p of trace.pauses || []) { evenements.push({ t: p.debut, type: 1 }); if (p.fin != null && p.fin < trace.fin) evenements.push({ t: p.fin, type: 0 }); }
  const points = [];
  for (const seg of trace.segments || []) for (const p of seg) points.push({ t: p.t, lat: p.lat, lon: p.lon, alt: p.alt });
  if (!points.length) for (const [t] of fc) points.push({ t });
  points.sort((a, b) => a.t - b.t);
  const flux = [...evenements.map((e) => ({ ...e, ev: true })), ...points].sort((a, b) => a.t - b.t || (a.ev ? -1 : 1));
  for (const x of flux) {
    if (x.ev) w.donnees(1, EV, [tsFit(x.t), 0, x.type]);
    else w.donnees(2, PT, [tsFit(x.t), x.lat == null ? null : x.lat / SEMI, x.lon == null ? null : x.lon / SEMI, x.alt == null ? null : (x.alt + 500) * 5, fcA(x.t)]);
  }
  w.donnees(1, EV, [tsFit(trace.fin), 0, 4]);
  const SES = [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [5, 1, 0x00], [6, 1, 0x00], [0, 1, 0x00], [1, 1, 0x00]];
  const dist = resume?.distanceM == null ? null : resume.distanceM * 100;
  const ecoule = (trace.fin - trace.debut);
  const chrono = resume?.dureeMs ?? ecoule;
  w.definir(3, 19, SES.slice(0, 5).concat([[0, 1, 0x00], [1, 1, 0x00]]));
  w.donnees(3, SES.slice(0, 5).concat([[0, 1, 0x00], [1, 1, 0x00]]), [tsFit(trace.fin), tsFit(trace.debut), ecoule, chrono, dist, 9, 1]);
  w.definir(4, 18, SES);
  w.donnees(4, SES, [tsFit(trace.fin), tsFit(trace.debut), ecoule, chrono, dist, sport, sousSport, 8, 1]);
  const ACT = [[253, 4, 0x86], [0, 4, 0x86], [1, 2, 0x84], [2, 1, 0x00], [3, 1, 0x00], [4, 1, 0x00]];
  w.definir(5, 34, ACT);
  w.donnees(5, ACT, [tsFit(trace.fin), chrono, 1, 0, 26, 1]);
  return w.fichier();
}
