/**
 * Lecture GPX, TCX et FIT dans le navigateur (ou Node).
 * Distance, durée, allure, dénivelé positif et tracé SVG.
 * Le FIT couvre les messages session (18) et record (20) du profil public.
 */

const FIT_EPOCH_MS = Date.UTC(1989, 11, 31);
const TABLE_CRC = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401,
  0x5000, 0x9c01, 0x8801, 0x4400,
];
const TAILLE_TYPE = {
  0: 1,
  1: 1,
  2: 1,
  3: 2,
  4: 2,
  5: 4,
  6: 4,
  7: 1,
  8: 4,
  9: 8,
  10: 1,
  11: 2,
  12: 4,
  13: 1,
  14: 8,
  15: 8,
  16: 8,
};

export function crcFit(octets, debut = 0, fin = octets.length) {
  let crc = 0;
  for (let i = debut; i < fin; i += 1) {
    const byte = octets[i];
    let tmp = TABLE_CRC[crc & 0xf];
    crc = ((crc >> 4) & 0x0fff) ^ tmp ^ TABLE_CRC[byte & 0xf];
    tmp = TABLE_CRC[crc & 0xf];
    crc = ((crc >> 4) & 0x0fff) ^ tmp ^ TABLE_CRC[(byte >> 4) & 0xf];
  }
  return crc & 0xffff;
}

export function haversineMetres(a, b) {
  const R = 6371000;
  const p1 = (a.lat * Math.PI) / 180;
  const p2 = (b.lat * Math.PI) / 180;
  const dp = ((b.lat - a.lat) * Math.PI) / 180;
  const dl = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function denivelePositif(elevations, seuil = 1) {
  let gain = 0;
  let precedent = null;
  for (const ele of elevations) {
    if (!Number.isFinite(ele)) continue;
    if (precedent != null && ele - precedent >= seuil) gain += ele - precedent;
    precedent = ele;
  }
  return Math.round(gain);
}

function decoderEntites(texte) {
  return String(texte).replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e) => {
    switch (e) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
        return "'";
      default:
        if (e[1] === "x") return String.fromCodePoint(parseInt(e.slice(2), 16));
        return String.fromCodePoint(Number(e.slice(1)));
    }
  });
}

function nomLocal(nom) {
  const i = nom.lastIndexOf(":");
  return (i >= 0 ? nom.slice(i + 1) : nom).toLowerCase();
}

export function analyserXml(source) {
  const s = String(source).replace(/^\uFEFF/, "");
  let i = 0;
  const eof = () => i >= s.length;
  const starts = (t) => s.startsWith(t, i);
  function skipWs() {
    while (!eof() && /\s/.test(s[i])) i += 1;
  }
  function readName() {
    const debut = i;
    while (!eof() && /[^\s/>=]/.test(s[i])) i += 1;
    return s.slice(debut, i);
  }
  function readValue() {
    const q = s[i];
    if (q !== '"' && q !== "'") return "";
    i += 1;
    let out = "";
    while (!eof() && s[i] !== q) {
      out += s[i];
      i += 1;
    }
    if (s[i] === q) i += 1;
    return decoderEntites(out);
  }
  function skipUntil(token) {
    const p = s.indexOf(token, i);
    i = p < 0 ? s.length : p + token.length;
  }
  function parseNodes() {
    const enfants = [];
    let texte = "";
    while (!eof()) {
      if (s[i] !== "<") {
        texte += s[i];
        i += 1;
        continue;
      }
      if (starts("</")) break;
      if (starts("<?")) {
        skipUntil("?>");
        continue;
      }
      if (starts("<!--")) {
        skipUntil("-->");
        continue;
      }
      if (starts("<!")) {
        skipUntil(">");
        continue;
      }
      const el = parseElement();
      if (el) enfants.push(el);
    }
    return { enfants, texte: decoderEntites(texte).trim() };
  }
  function parseElement() {
    if (s[i] !== "<") return null;
    i += 1;
    const nom = nomLocal(readName());
    const attributs = {};
    while (!eof()) {
      skipWs();
      if (starts("/>") || s[i] === ">") break;
      const cle = nomLocal(readName());
      skipWs();
      let val = "";
      if (s[i] === "=") {
        i += 1;
        skipWs();
        val = readValue();
      }
      if (cle) attributs[cle] = val;
    }
    if (starts("/>")) {
      i += 2;
      return { nom, attributs, enfants: [], texte: "" };
    }
    if (s[i] === ">") i += 1;
    const contenu = parseNodes();
    if (starts("</")) {
      i += 2;
      readName();
      skipWs();
      if (s[i] === ">") i += 1;
    }
    return { nom, attributs, enfants: contenu.enfants, texte: contenu.texte };
  }
  skipWs();
  while (starts("<?") || starts("<!--") || starts("<!")) {
    if (starts("<?")) skipUntil("?>");
    else if (starts("<!--")) skipUntil("-->");
    else skipUntil(">");
    skipWs();
  }
  if (eof() || s[i] !== "<") return null;
  return parseElement();
}

export function collecter(noeud, nom, out = []) {
  if (!noeud) return out;
  if (noeud.nom === nom) out.push(noeud);
  for (const enfant of noeud.enfants || []) collecter(enfant, nom, out);
  return out;
}

function enfant(noeud, nom) {
  return noeud?.enfants?.find((e) => e.nom === nom) || null;
}

function texteEnfant(noeud, nom) {
  return enfant(noeud, nom)?.texte ?? null;
}

function nombre(texte) {
  if (texte == null || texte === "") return null;
  const n = Number(String(texte).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function tempsMs(texte) {
  if (!texte) return null;
  const t = Date.parse(texte);
  return Number.isFinite(t) ? t : null;
}

function pointGpx(noeud) {
  return {
    lat: nombre(noeud.attributs.lat),
    lon: nombre(noeud.attributs.lon),
    ele: nombre(texteEnfant(noeud, "ele")),
    distance: null,
    tempsMs: tempsMs(texteEnfant(noeud, "time")),
  };
}

export function analyserGpx(xml) {
  const racine = analyserXml(xml);
  if (!racine) return { ok: false, erreur: "Fichier GPX illisible." };
  let noeuds = collecter(racine, "trkpt");
  if (!noeuds.length) noeuds = collecter(racine, "rtept");
  if (!noeuds.length) noeuds = collecter(racine, "wpt");
  return finaliser("gpx", noeuds.map(pointGpx), null);
}

export function analyserTcx(xml) {
  const racine = analyserXml(xml);
  if (!racine) return { ok: false, erreur: "Fichier TCX illisible." };
  const points = collecter(racine, "trackpoint").map((noeud) => {
    const position = enfant(noeud, "position");
    return {
      lat: nombre(texteEnfant(position, "latitudedegrees")),
      lon: nombre(texteEnfant(position, "longitudedegrees")),
      ele: nombre(texteEnfant(noeud, "altitudemeters")),
      distance: nombre(texteEnfant(noeud, "distancemeters")),
      tempsMs: tempsMs(texteEnfant(noeud, "time")),
    };
  });
  let distance = 0;
  let duree = 0;
  let aDistance = false;
  let aDuree = false;
  for (const lap of collecter(racine, "lap")) {
    const d = nombre(texteEnfant(lap, "distancemeters"));
    const t = nombre(texteEnfant(lap, "totaltimeseconds"));
    if (d != null) {
      distance += d;
      aDistance = true;
    }
    if (t != null) {
      duree += t;
      aDuree = true;
    }
  }
  const resume = {
    distance: aDistance ? distance : null,
    duree: aDuree ? duree : null,
    denivele: null,
  };
  return finaliser("tcx", points, resume);
}

function enOctets(donnees) {
  if (donnees instanceof Uint8Array) return donnees;
  if (donnees instanceof ArrayBuffer) return new Uint8Array(donnees);
  throw new Error("binaire");
}

function lireU(octets, pos, taille, arch) {
  let v = 0;
  if (arch === 0) {
    for (let i = 0; i < taille; i += 1) v += octets[pos + i] * 2 ** (8 * i);
  } else {
    for (let i = 0; i < taille; i += 1) v = v * 256 + octets[pos + i];
  }
  return v;
}

function lireS(octets, pos, taille, arch) {
  const u = lireU(octets, pos, taille, arch);
  const signe = 2 ** (taille * 8 - 1);
  return u >= signe ? u - 2 ** (taille * 8) : u;
}

function invalide(type, brut) {
  if (type === 1) return brut === 0x7f;
  if (type === 0 || type === 2 || type === 10 || type === 13) return brut === 0xff;
  if (type === 3) return brut === 0x7fff;
  if (type === 4 || type === 11) return brut === 0xffff;
  if (type === 5) return brut === 0x7fffffff;
  if (type === 6 || type === 12) return brut === 0xffffffff;
  return false;
}

function lireMessage(octets, pos, fin, def, ignorerHorodatage = false) {
  const champs = {};
  for (const f of def.fields) {
    if (ignorerHorodatage && f.num === 253) continue;
    if (pos + f.size > fin) return null;
    const tailleBase = TAILLE_TYPE[f.type] || 0;
    if (f.type !== 7 && f.size === tailleBase && tailleBase > 0 && tailleBase <= 8) {
      const signe = f.type === 1 || f.type === 3 || f.type === 5 || f.type === 14;
      const brut = signe ? lireS(octets, pos, f.size, def.arch) : lireU(octets, pos, f.size, def.arch);
      champs[f.num] = invalide(f.type, brut) ? null : brut;
    }
    pos += f.size;
  }
  for (const d of def.devFields) {
    if (pos + d.size > fin) return null;
    pos += d.size;
  }
  return { pos, champs };
}

function pointRecord(champs) {
  const lat = champs[0] == null ? null : champs[0] * (180 / 2 ** 31);
  const lon = champs[1] == null ? null : champs[1] * (180 / 2 ** 31);
  const eleBrut = champs[78] != null ? champs[78] : champs[2];
  const ele = eleBrut == null ? null : eleBrut / 5 - 500;
  const distance = champs[5] == null ? null : champs[5] / 100;
  const temps = champs[253];
  return {
    lat,
    lon,
    ele,
    distance,
    tempsMs: temps == null ? null : FIT_EPOCH_MS + temps * 1000,
  };
}

export function analyserFit(donnees) {
  let octets;
  try {
    octets = enOctets(donnees);
  } catch {
    return { ok: false, erreur: "Fichier FIT illisible." };
  }
  if (octets.length < 12) return { ok: false, erreur: "Fichier FIT trop court." };
  const tailleEntete = octets[0];
  if ((tailleEntete !== 12 && tailleEntete !== 14) || octets.length < tailleEntete) {
    return { ok: false, erreur: "En-tête FIT non reconnu." };
  }
  const signature = String.fromCharCode(octets[8], octets[9], octets[10], octets[11]);
  if (signature !== ".FIT") return { ok: false, erreur: "Signature FIT absente." };
  const tailleDonnees = lireU(octets, 4, 4, 0);
  const debut = tailleEntete;
  const fin = debut + tailleDonnees;
  if (fin > octets.length) return { ok: false, erreur: "Fichier FIT tronqué." };

  let crcValide = null;
  if (octets.length >= fin + 2) {
    crcValide = lireU(octets, fin, 2, 0) === crcFit(octets, 0, fin);
  }

  const defs = new Map();
  const points = [];
  let seance = null;
  let dernierTemps = null;
  let pos = debut;

  while (pos < fin) {
    const entete = octets[pos];
    pos += 1;
    if (entete & 0x80) {
      const local = (entete >> 5) & 0x3;
      const def = defs.get(local);
      if (!def) return { ok: false, erreur: "Message FIT sans définition." };
      const lu = lireMessage(octets, pos, fin, def, true);
      if (!lu) return { ok: false, erreur: "Message FIT tronqué." };
      pos = lu.pos;
      if (dernierTemps != null) {
        const offset = entete & 0x1f;
        let temps = (dernierTemps & ~0x1f) + offset;
        if (temps < dernierTemps) temps += 0x20;
        lu.champs[253] = temps;
        dernierTemps = temps;
      }
      if (def.global === 20) points.push(pointRecord(lu.champs));
      continue;
    }
    const local = entete & 0x0f;
    if (entete & 0x40) {
      if (pos + 5 > fin) return { ok: false, erreur: "Définition FIT tronquée." };
      pos += 1;
      const arch = octets[pos];
      pos += 1;
      const global = lireU(octets, pos, 2, arch);
      pos += 2;
      const nb = octets[pos];
      pos += 1;
      const fields = [];
      for (let n = 0; n < nb; n += 1) {
        if (pos + 3 > fin) return { ok: false, erreur: "Champ FIT tronqué." };
        const num = octets[pos];
        const size = octets[pos + 1];
        const type = octets[pos + 2] & 0x1f;
        pos += 3;
        fields.push({ num, size, type });
      }
      const devFields = [];
      if (entete & 0x20) {
        if (pos >= fin) return { ok: false, erreur: "Champs développeur FIT tronqués." };
        const nd = octets[pos];
        pos += 1;
        for (let n = 0; n < nd; n += 1) {
          if (pos + 3 > fin) return { ok: false, erreur: "Champ développeur FIT tronqué." };
          devFields.push({ num: octets[pos], size: octets[pos + 1] });
          pos += 3;
        }
      }
      defs.set(local, { arch, global, fields, devFields });
      continue;
    }
    const def = defs.get(local);
    if (!def) return { ok: false, erreur: "Message FIT sans définition." };
    const lu = lireMessage(octets, pos, fin, def);
    if (!lu) return { ok: false, erreur: "Message FIT tronqué." };
    pos = lu.pos;
    if (lu.champs[253] != null) dernierTemps = lu.champs[253];
    if (def.global === 20) points.push(pointRecord(lu.champs));
    else if (def.global === 18 && !seance) {
      seance = {
        distance: lu.champs[9] == null ? null : lu.champs[9] / 100,
        duree: lu.champs[7] == null ? null : lu.champs[7] / 1000,
        denivele: lu.champs[22] == null ? null : lu.champs[22],
      };
    }
  }

  const resultat = finaliser("fit", points, seance);
  if (resultat.ok) resultat.crcValide = crcValide;
  return resultat;
}

export function analyserFichier(nom, octets, texte) {
  const ext = String(nom || "").split(".").pop().toLowerCase();
  const binaire = octets instanceof Uint8Array ? octets : octets instanceof ArrayBuffer ? new Uint8Array(octets) : null;
  const signature =
    binaire &&
    binaire.length > 11 &&
    String.fromCharCode(binaire[8], binaire[9], binaire[10], binaire[11]) === ".FIT";
  if (ext === "fit" || signature) {
    if (!binaire) return { ok: false, erreur: "Fichier FIT illisible." };
    return analyserFit(binaire);
  }
  const source = typeof texte === "string" ? texte : binaire ? new TextDecoder().decode(binaire) : "";
  if (!source.trim()) return { ok: false, erreur: "Fichier vide." };
  if (ext === "tcx" || /TrainingCenterDatabase/i.test(source)) return analyserTcx(source);
  if (ext === "gpx" || /<gpx[\s>]/i.test(source)) return analyserGpx(source);
  return { ok: false, erreur: "Format non reconnu. Utilisez un fichier GPX, TCX ou FIT." };
}

function serieCumulative(points) {
  const avecDistance = points.filter((p) => Number.isFinite(p.distance)).length;
  const utiliserDistance = avecDistance >= Math.max(1, Math.ceil(points.length / 2));
  let cum = 0;
  let precedent = null;
  return points.map((p) => {
    if (utiliserDistance && Number.isFinite(p.distance)) cum = p.distance;
    else if (precedent && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isFinite(precedent.lat)) {
      cum += haversineMetres(precedent, p);
    }
    if (Number.isFinite(p.lat) && Number.isFinite(p.lon)) precedent = p;
    return { ...p, cum };
  });
}

function interpolerTemps(serie, cible) {
  let avant = null;
  let apres = null;
  for (const p of serie) {
    if (p.tempsMs == null) continue;
    if (p.cum <= cible) avant = p;
    if (p.cum >= cible) {
      apres = p;
      break;
    }
  }
  const t0 = serie.find((p) => p.tempsMs != null)?.tempsMs;
  if (t0 == null || !avant || !apres) return null;
  if (apres.cum === avant.cum) return (avant.tempsMs - t0) / 1000;
  const ratio = (cible - avant.cum) / (apres.cum - avant.cum);
  return (avant.tempsMs + ratio * (apres.tempsMs - avant.tempsMs) - t0) / 1000;
}

export function cheminSvg(points, largeur = 320, hauteur = 200, marge = 16) {
  const pts = (points || []).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (!pts.length) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of pts) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const dx = maxLon - minLon || 1e-6;
  const dy = maxLat - minLat || 1e-6;
  const iw = largeur - 2 * marge;
  const ih = hauteur - 2 * marge;
  const echelle = Math.min(iw / dx, ih / dy);
  const ox = marge + (iw - dx * echelle) / 2;
  const oy = marge + (ih - dy * echelle) / 2;
  const xy = pts.map((p) => [
    Math.round((ox + (p.lon - minLon) * echelle) * 10) / 10,
    Math.round((oy + (maxLat - p.lat) * echelle) * 10) / 10,
  ]);
  const d = xy.map((p, index) => `${index === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ");
  return { d, largeur, hauteur, depart: xy[0], arrivee: xy[xy.length - 1] };
}

function finaliser(format, pointsBruts, resume) {
  const points = (pointsBruts || []).filter(Boolean);
  const serie = serieCumulative(points);
  const dernier = serie.length ? serie[serie.length - 1].cum : 0;
  let distance = dernier > 1 ? dernier : null;
  if (distance == null && resume?.distance > 0) distance = resume.distance;

  const temps = serie.map((p) => p.tempsMs).filter((t) => t != null);
  let duree = null;
  if (temps.length >= 2) duree = (temps[temps.length - 1] - temps[0]) / 1000;
  else if (resume?.duree > 0) duree = resume.duree;

  const elevations = serie.map((p) => p.ele).filter((e) => Number.isFinite(e));
  let denivele = elevations.length >= 2 ? denivelePositif(elevations) : null;
  if (denivele == null && resume?.denivele != null) denivele = Math.round(resume.denivele);

  if (!(distance > 0) && !(duree > 0)) {
    return { ok: false, erreur: "Aucun point de trace ni résumé de séance dans ce fichier." };
  }

  const distanceMetres = distance != null ? Math.round(distance) : null;
  const dureeSecondes = duree != null ? Math.round(duree) : null;
  const allure =
    distanceMetres > 0 && dureeSecondes > 0 ? dureeSecondes / (distanceMetres / 1000) : null;
  const kmMax = distanceMetres ? Math.floor(distanceMetres / 1000) : 0;
  const passages = [];
  let cumulPrecedent = 0;
  for (let km = 1; km <= kmMax; km += 1) {
    const cumul = interpolerTemps(serie, km * 1000);
    if (cumul == null) break;
    passages.push({ km, secondes: Math.max(0, cumul - cumulPrecedent), cumul });
    cumulPrecedent = cumul;
  }

  return {
    ok: true,
    format,
    distanceMetres,
    dureeSecondes,
    allureSecondesParKm: allure,
    denivelePositifMetres: denivele,
    points: serie.map(({ lat, lon, ele, tempsMs, cum }) => ({
      lat,
      lon,
      ele,
      tempsMs,
      distance: cum,
    })),
    trace: cheminSvg(serie),
    passages,
  };
}
