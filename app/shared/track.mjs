// Moteur d'enregistrement d'une sortie (trace-v1).
// Pur et déterministe : il reçoit des positions horodatées et ne lit jamais l'horloge.
// Règles :
//  - une position moins précise que PRECISION_MAX_M est rejetée (comptée, jamais tracée) ;
//  - sans position valable pendant plus de LACUNE_S, la distance n'est pas comptée :
//    un nouveau segment commence et la lacune est notée ;
//  - un déplacement impossible pour le sport (saut GPS) est rejeté ; si trois positions
//    cohérentes entre elles suivent, un nouveau segment commence à partir d'elles ;
//  - la pause coupe le segment : rien n'est compté pendant la pause ;
//  - les records ne traversent jamais une pause ni une lacune ;
//  - option `filtre` : chaque position acceptée passe dans un filtre de Kalman (shared/filtre-gps.mjs)
//    qui lisse le bruit et écarte les aberrations ; à l'arrêt (vitesse lissée basse quelques secondes),
//    aucun point n'est ajouté : la distance ne dérive pas ;
//  - option `autoPause` : cet arrêt devient une pause automatique (temps non compté), levée dès
//    que l'athlète repart ;
//  - le temps d'une fermeture de l'application (« rechargement ») n'est pas compté dans l'effort ;
//  - la fréquence cardiaque (capteur Bluetooth ou montre) est une série séparée [t, bpm].

import { distanceM, coordonneeValide } from './geo.mjs';
import { sport as sportDe } from './sports.mjs';
import { creerFiltre, filtrer, vitesse as vitesseFiltre } from './filtre-gps.mjs';

export const PRECISION_MAX_M = 50;
export const LACUNE_S = 20;
export const DEPLACEMENT_MIN_M = 2;
/** Avec le filtre : pas minimal entre deux points gardés (le bruit latéral ne s'additionne plus). */
export const PAS_FILTRE_M = 5;
export const PAS_FILTRE_MAX_M = 12;
export const SIGNAL_PERDU_MS = 10000;
/** Durée à vitesse basse avant de déclarer l'arrêt (ms). */
export const ARRET_MS = 4000;
export const FC_MIN = 25, FC_MAX = 250;
export const DISTANCES_EFFORTS = [400, 1000, 1609.344, 5000, 10000, 21097.5, 42195];
export const LIBELLES_EFFORTS = {
  400: '400 m', 1000: '1 km', 1609.344: '1 mille', 5000: '5 km', 10000: '10 km', 21097.5: 'Semi-marathon', 42195: 'Marathon',
};
const MAX_POINTS = 60000;

export function creerTrace(sportId, t, { gps = true, filtre = false, autoPause = false } = {}) {
  const tr = {
    v: 1, sport: sportId, gps: gps && !!sportDe(sportId)?.gps, debut: t, fin: null, etat: 'enregistrement',
    segments: [[]], pauses: [], tours: [], lacunes: [], interruptions: [], fc: [],
    rejets: { precision: 0, saut: 0, filtre: 0 }, candidats: [], dernierBonT: null, dernierFix: null,
  };
  if (filtre && tr.gps) Object.assign(tr, { filtre: creerFiltre(sportId), arret: null, lentDepuis: null, autoPause: !!autoPause });
  return tr;
}

/** Active ou coupe la pause automatique en cours de sortie. */
export function reglerAutoPause(tr, actif, t) {
  if (!tr.filtre) return false;
  tr.autoPause = !!actif;
  const der = tr.pauses[tr.pauses.length - 1];
  if (!actif && der?.auto && der.fin == null) der.fin = t;
  if (actif && tr.arret && tr.etat === 'enregistrement' && !(der && der.fin == null)) tr.pauses.push({ debut: t, fin: null, auto: true });
  return true;
}

function fermerAutoPause(tr, t) {
  const der = tr.pauses[tr.pauses.length - 1];
  if (der?.auto && der.fin == null) der.fin = Math.max(der.debut, t);
}

const arrondi6 = (x) => Math.round(x * 1e6) / 1e6;

function segmentCourant(tr) {
  return tr.segments[tr.segments.length - 1];
}

function coherents(points, vmax) {
  for (let i = 1; i < points.length; i++) {
    const dt = (points[i].t - points[i - 1].t) / 1000;
    if (dt <= 0 || distanceM(points[i - 1], points[i]) / dt > vmax * 1.3) return false;
  }
  return true;
}

/**
 * Ajoute une position {t, lat, lon, acc, alt?, vit?} (vit : vitesse Doppler de l'appareil en m/s, facultative,
 * jamais stockée). Renvoie ce qui s'est passé : 'ok', 'immobile', 'imprecis', 'saut', 'lacune',
 * 'nouveau-segment', 'filtre' (aberration écartée), 'arret', 'ignore', 'invalide'.
 */
export function ajouterPosition(tr, pos) {
  if (tr.etat !== 'enregistrement' || !tr.gps) return 'ignore';
  const p = { t: Math.round(pos.t), lat: +pos.lat, lon: +pos.lon, acc: Math.round(+pos.acc * 10) / 10 };
  if (Number.isFinite(pos.alt)) p.alt = Math.round(pos.alt * 10) / 10;
  if (!coordonneeValide(p.lat, p.lon) || !Number.isFinite(p.t)) return 'invalide';
  tr.dernierFix = { t: p.t, acc: p.acc };
  if (!(p.acc <= PRECISION_MAX_M)) { tr.rejets.precision++; return 'imprecis'; }

  const seg = segmentCourant(tr);
  const prec = seg[seg.length - 1];
  if (!prec) {
    if (nombrePoints(tr) >= MAX_POINTS) return 'ignore';
    if (tr.filtre) { tr.filtre.x = null; filtrer(tr.filtre, p); }
    seg.push(p); tr.dernierBonT = p.t; return 'ok';
  }
  if (p.t <= prec.t) return 'ignore';

  const d = distanceM(prec, p);
  const dt = (p.t - prec.t) / 1000;
  const vmax = sportDe(tr.sport)?.vitesseMaxMs || 25;

  // Saut GPS : vitesse impossible pour le sport.
  if (d > 25 && d / dt > vmax * 1.3) {
    tr.rejets.saut++;
    tr.candidats.push(p);
    if (tr.candidats.length >= 3 && coherents(tr.candidats, vmax)) {
      tr.lacunes.push({ debut: prec.t, fin: tr.candidats[0].t, raison: 'saut', ecartM: Math.round(distanceM(prec, tr.candidats[0])) });
      tr.segments.push(tr.candidats.slice());
      tr.candidats = [];
      tr.dernierBonT = p.t;
      if (tr.filtre) { tr.filtre.x = null; filtrer(tr.filtre, p); }
      return 'nouveau-segment';
    }
    return 'saut';
  }
  tr.candidats = [];

  // Lacune : aucune position valable depuis trop longtemps.
  const depuisBon = tr.dernierBonT == null ? 0 : (p.t - tr.dernierBonT) / 1000;
  tr.dernierBonT = p.t;
  if (depuisBon > LACUNE_S) {
    tr.lacunes.push({ debut: prec.t, fin: p.t, raison: 'signal', ecartM: Math.round(d) });
    tr.segments.push([p]);
    if (tr.filtre) { tr.filtre.x = null; filtrer(tr.filtre, p); }
    return 'lacune';
  }
  let q = p;
  if (tr.filtre) {
    const r = filtrer(tr.filtre, p);
    if (r.etat === 'refus') { tr.rejets.filtre = (tr.rejets.filtre || 0) + 1; return 'filtre'; }
    q = { ...p, lat: arrondi6(r.lat), lon: arrondi6(r.lon) };
    if (r.etat === 'reprise') {
      // Décalage persistant confirmé par plusieurs positions : on repart sans compter le saut.
      tr.rejets.filtre = (tr.rejets.filtre || 0) + 1;
      tr.lacunes.push({ debut: prec.t, fin: p.t, raison: 'saut', ecartM: Math.round(d) });
      tr.segments.push([q]);
      return 'nouveau-segment';
    }
    const vA = sportDe(tr.sport)?.vitesseArretMs || 0.5;
    // Vitesse Doppler de l'appareil (coords.speed) quand elle existe : plus fiable que la position à l'arrêt.
    const doppler = Number.isFinite(pos.vit) && pos.vit >= 0;
    const v = doppler ? pos.vit : r.vitesse;
    if (doppler) tr.doppler = { v: tr.doppler && p.t - tr.doppler.t < 5000 ? 0.7 * tr.doppler.v + 0.3 * pos.vit : pos.vit, t: p.t };
    if (!tr.arret) {
      if (v < vA) {
        tr.lentDepuis ??= p.t;
        if (p.t - tr.lentDepuis >= ARRET_MS) {
          tr.arret = { debut: tr.lentDepuis, lat: prec.lat, lon: prec.lon };
          const der = tr.pauses[tr.pauses.length - 1];
          if (tr.autoPause) tr.pauses.push({ debut: Math.max(tr.lentDepuis, der?.fin ?? -Infinity), fin: null, auto: true });
          return 'arret';
        }
      } else tr.lentDepuis = null;
    } else {
      // Reprise : vitesse nettement au-dessus du seuil ET vraiment éloigné du point d'arrêt.
      if (v > vA * 1.6 && (doppler || distanceM(tr.arret, q) > Math.max(8, p.acc))) {
        fermerAutoPause(tr, p.t);
        tr.arret = null; tr.lentDepuis = null;
      } else return 'arret';
    }
  }
  if (distanceM(prec, q) < (tr.filtre ? Math.min(PAS_FILTRE_MAX_M, Math.max(PAS_FILTRE_M, p.acc)) : DEPLACEMENT_MIN_M)) return 'immobile';
  if (nombrePoints(tr) >= MAX_POINTS) return 'ignore';
  seg.push(q);
  return 'ok';
}

/** Ajoute une mesure de fréquence cardiaque (battements par minute). Renvoie vrai si elle est gardée. */
export function ajouterFc(tr, t, bpm) {
  if (tr.etat !== 'enregistrement') return false;
  const b = Math.round(Number(bpm));
  if (!Number.isFinite(t) || !(b >= FC_MIN && b <= FC_MAX)) return false;
  tr.fc ||= [];
  const der = tr.fc[tr.fc.length - 1];
  if (der && t - der[0] < 900) return false;
  if (tr.fc.length >= MAX_POINTS) return false;
  tr.fc.push([Math.round(t), b]);
  return true;
}

export function pause(tr, t) {
  if (tr.etat !== 'enregistrement') return false;
  fermerAutoPause(tr, t);
  tr.etat = 'pause';
  tr.pauses.push({ debut: t, fin: null });
  tr.candidats = [];
  return true;
}

export function reprendre(tr, t) {
  if (tr.etat !== 'pause') return false;
  tr.pauses[tr.pauses.length - 1].fin = t;
  tr.etat = 'enregistrement';
  if (segmentCourant(tr).length) tr.segments.push([]);
  tr.dernierBonT = null;
  if (tr.filtre) { tr.filtre.x = null; tr.arret = null; tr.lentDepuis = null; }
  return true;
}

/** Note une interruption de l'application (arrière-plan, rechargement). */
export function noterInterruption(tr, debut, fin, raison) {
  if (fin - debut < 3000) return;
  tr.interruptions.push({ debut, fin, raison });
}

export function tour(tr, t) {
  if (tr.etat === 'termine') return null;
  const r = mesures(tr, t);
  const precedent = tr.tours[tr.tours.length - 1];
  if (precedent && r.dureeMs - precedent.dureeMs < 1000) return null;
  const tr2 = { t, distanceM: r.distanceM, dureeMs: r.dureeMs };
  tr.tours.push(tr2);
  return tr2;
}

export function terminer(tr, t) {
  if (tr.etat === 'termine') return;
  const der = tr.pauses[tr.pauses.length - 1];
  if (der && der.fin == null) der.fin = Math.max(der.debut, t);
  tr.etat = 'termine';
  tr.fin = t;
  tr.segments = tr.segments.filter((s) => s.length);
  tr.candidats = [];
}

export function nombrePoints(tr) {
  let n = 0;
  for (const s of tr.segments) n += s.length;
  return n;
}

function longueurSegment(seg) {
  let d = 0;
  for (let i = 1; i < seg.length; i++) d += distanceM(seg[i - 1], seg[i]);
  return d;
}

/** Plages non comptées dans l'effort : pauses (manuelles ou automatiques) et fermetures de l'application. */
function plagesExclues(tr) {
  const l = [...tr.pauses, ...(tr.interruptions || []).filter((x) => x.raison === 'rechargement')]
    .map((x) => [x.debut, x.fin]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of l) {
    const der = out[out.length - 1];
    if (der && (der[1] == null || a <= der[1])) { if (der[1] != null) der[1] = b == null ? null : Math.max(der[1], b); } else out.push([a, b]);
  }
  return out;
}

function pausesAvant(tr, t, plages = plagesExclues(tr)) {
  let ms = 0;
  for (const [debut, f] of plages) {
    if (debut >= t) break;
    ms += Math.min(f ?? t, t) - debut;
  }
  return ms;
}

/** Mesures instantanées : distance comptée, temps hors pauses, temps écoulé. */
export function mesures(tr, maintenant) {
  const fin = tr.fin ?? maintenant;
  const ecouleMs = Math.max(0, fin - tr.debut);
  const dureeMs = Math.max(0, ecouleMs - pausesAvant(tr, fin));
  let d = 0;
  for (const s of tr.segments) d += longueurSegment(s);
  return { distanceM: tr.gps ? d : null, dureeMs, ecouleMs };
}

/** Allure sur la dernière minute de déplacement mesuré (s/km), ou null si la mesure est insuffisante. */
export function allureRecente(tr, maintenant, fenetreS = 60) {
  if (tr.etat !== 'enregistrement') return null;
  const seg = segmentCourant(tr);
  if (seg.length < 2) return null;
  const dernier = seg[seg.length - 1];
  if (maintenant - dernier.t > SIGNAL_PERDU_MS) return null;
  let i = seg.length - 1, d = 0;
  while (i > 0 && dernier.t - seg[i - 1].t <= fenetreS * 1000) { d += distanceM(seg[i - 1], seg[i]); i--; }
  const dt = (dernier.t - seg[i].t) / 1000;
  if (dt < 20 || d < 30) return null;
  return dt / (d / 1000);
}

/** Allure instantanée (s/km) tirée de la vitesse lissée du filtre ; null à l'arrêt ou sans mesure récente. */
export function allureInstantanee(tr, maintenant) {
  if (!tr.filtre || tr.etat !== 'enregistrement' || tr.arret || tr.filtre.t == null) return null;
  if (maintenant - tr.filtre.t > SIGNAL_PERDU_MS) return null;
  // Vitesse Doppler lissée de l'appareil si elle est fournie, sinon vitesse estimée par le filtre.
  const v = tr.doppler && maintenant - tr.doppler.t <= SIGNAL_PERDU_MS ? tr.doppler.v : vitesseFiltre(tr.filtre);
  return v >= 0.5 ? 1000 / v : null;
}

/** Vrai si l'athlète est détecté à l'arrêt ; `auto` si une pause automatique est ouverte. */
export function etatArret(tr) {
  const der = tr.pauses[tr.pauses.length - 1];
  return { arret: !!tr.arret, auto: !!(der?.auto && der.fin == null) };
}

/** Qualité du signal à partir de la précision (m) et de l'âge de la dernière position (ms). */
export function qualiteSignal(acc, ageMs) {
  if (acc == null || ageMs == null) return 'aucun';
  if (ageMs > SIGNAL_PERDU_MS) return 'perdu';
  if (acc <= 10) return 'excellent';
  if (acc <= 20) return 'bon';
  if (acc <= PRECISION_MAX_M) return 'faible';
  return 'insuffisant';
}

export const LIBELLES_SIGNAL = {
  aucun: 'Recherche du signal GPS…',
  perdu: 'Signal GPS perdu',
  excellent: 'Signal GPS excellent',
  bon: 'Signal GPS bon',
  faible: 'Signal GPS faible',
  insuffisant: 'Signal GPS insuffisant',
};

/** Points avec temps hors pauses et distance cumulée (par segment). */
function pointsMesures(tr) {
  const plages = plagesExclues(tr);
  return tr.segments.map((seg) => {
    let cum = 0;
    return seg.map((p, i) => {
      if (i) cum += distanceM(seg[i - 1], p);
      return { t: p.t, m: (p.t - tr.debut) - pausesAvant(tr, p.t, plages), d: cum };
    });
  });
}

/** Meilleur temps (ms) sur exactement `cible` mètres, sans traverser pause ni lacune. */
function meilleurEffort(segMes, cible) {
  let meilleur = null;
  for (const pts of segMes) {
    if (!pts.length || pts[pts.length - 1].d < cible) continue;
    let j = 0;
    for (let i = 0; i < pts.length; i++) {
      const vise = pts[i].d + cible;
      while (j < pts.length && pts[j].d < vise) j++;
      if (j >= pts.length) break;
      const a = pts[j - 1], b = pts[j];
      const f = b.d === a.d ? 0 : (vise - a.d) / (b.d - a.d);
      const tFin = a.m + f * (b.m - a.m);
      const ms = tFin - pts[i].m;
      if (ms > 0 && (meilleur === null || ms < meilleur)) meilleur = ms;
    }
  }
  return meilleur === null ? null : Math.round(meilleur);
}

/** Temps de passage à chaque kilomètre complet, et dernier kilomètre partiel. */
function kilometres(segMes, tr, unite = 1000) {
  const res = [];
  let base = 0, tDernier = 0, borne = unite, n = 1;
  for (const pts of segMes) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      while (base + b.d >= borne) {
        const f = (borne - base - a.d) / (b.d - a.d || 1);
        const tPassage = a.m + Math.max(0, Math.min(1, f)) * (b.m - a.m);
        res.push({ n, distanceM: unite, dureeMs: Math.round(tPassage - tDernier), partiel: false });
        tDernier = tPassage; borne += unite; n++;
      }
    }
    if (pts.length) base += pts[pts.length - 1].d;
  }
  const reste = base - (borne - unite);
  const fin = mesures(tr, tr.fin ?? tr.debut).dureeMs;
  if (reste >= 50) res.push({ n, distanceM: Math.round(reste), dureeMs: Math.round(fin - tDernier), partiel: true });
  return res;
}

const allureDe = (dureeMs, distM) => (distM >= 50 ? dureeMs / 1000 / (distM / 1000) : null);

/**
 * Résumé complet d'une sortie terminée. C'est le serveur qui fait foi :
 * il recalcule ce résumé à partir de la trace reçue.
 */
export function resumer(tr) {
  const fin = tr.fin ?? tr.debut;
  const { distanceM: dist, dureeMs, ecouleMs } = mesures(tr, fin);
  const sp = sportDe(tr.sport);
  const segMes = tr.gps ? pointsMesures(tr) : [];

  const tours = [];
  let prec = { distanceM: 0, dureeMs: 0 };
  tr.tours.forEach((t, i) => {
    const dd = t.distanceM == null ? null : t.distanceM - prec.distanceM;
    const dt = t.dureeMs - prec.dureeMs;
    tours.push({ n: i + 1, distanceM: dd, dureeMs: dt, allureSecKm: dd == null ? null : allureDe(dt, dd), fin: false });
    prec = t;
  });
  if (tours.length) {
    const dd = dist == null ? null : dist - prec.distanceM;
    const dt = dureeMs - prec.dureeMs;
    if (dt >= 1000) tours.push({ n: tours.length + 1, distanceM: dd, dureeMs: dt, allureSecKm: dd == null ? null : allureDe(dt, dd), fin: true });
  }

  const lacMs = tr.lacunes.reduce((s, l) => s + (l.fin - l.debut), 0);
  const intMs = tr.interruptions.reduce((s, l) => s + (l.fin - l.debut), 0);
  const raisons = [];
  if (tr.gps) {
    if (dist < 200) raisons.push('Moins de 200 m mesurés : distance trop courte pour être fiable.');
    if (tr.lacunes.some((l) => l.fin - l.debut > 60000) || lacMs > Math.max(60000, dureeMs * 0.1)) {
      raisons.push(`Signal GPS perdu pendant ${Math.round(lacMs / 1000)} s : la distance de ces passages n’est pas comptée.`);
    }
  }
  if (intMs > 0) raisons.push(`Application interrompue pendant ${Math.round(intMs / 1000)} s : le suivi a pu être suspendu.`);
  if (dureeMs < 60000) raisons.push('Moins d’une minute enregistrée.');

  const exclues = plagesExclues(tr);
  const fcs = (tr.fc || []).filter(([t]) => !exclues.some(([a, b]) => t >= a && t < (b ?? Infinity)));
  const fc = fcs.length >= 10 ? { moy: Math.round(fcs.reduce((s, x) => s + x[1], 0) / fcs.length), max: Math.max(...fcs.map((x) => x[1])), nb: fcs.length } : null;
  const efforts = {};
  if (tr.gps && sp?.records) {
    for (const cible of DISTANCES_EFFORTS) {
      const ms = meilleurEffort(segMes, cible);
      if (ms !== null) efforts[cible] = ms;
    }
  }

  return {
    sport: tr.sport,
    gps: tr.gps,
    debut: tr.debut,
    fin,
    distanceM: dist == null ? null : Math.round(dist),
    dureeMs,
    ecouleMs,
    pausesMs: ecouleMs - dureeMs,
    allureSecKm: dist == null ? null : allureDe(dureeMs, dist),
    tours,
    kilometres: tr.gps ? kilometres(segMes, tr) : [],
    lacunes: { nb: tr.lacunes.length, dureeMs: lacMs, ecartM: tr.lacunes.reduce((s, l) => s + (l.ecartM || 0), 0) },
    interruptions: { nb: tr.interruptions.length, dureeMs: intMs },
    rejets: { ...tr.rejets },
    autoPauses: tr.pauses.filter((p) => p.auto).length,
    fc,
    nbPoints: nombrePoints(tr),
    efforts,
    complet: raisons.length === 0,
    raisons,
  };
}

/**
 * Vérifie et normalise une trace reçue (du navigateur ou d'un fichier).
 * Lève une erreur au message lisible si la trace n'est pas acceptable.
 */
export function validerTrace(o) {
  if (!o || typeof o !== 'object') throw new Error('Trace absente.');
  if (!sportDe(o.sport)) throw new Error('Sport inconnu.');
  const debut = Number(o.debut), fin = Number(o.fin);
  if (!Number.isFinite(debut) || !Number.isFinite(fin) || fin < debut) throw new Error('Horaires de la sortie invalides.');
  if (fin - debut > 48 * 3600e3) throw new Error('Sortie de plus de 48 h refusée.');
  const segs = Array.isArray(o.segments) ? o.segments : [];
  let n = 0;
  const segments = segs.map((s) => {
    if (!Array.isArray(s)) throw new Error('Segment invalide.');
    let tPrec = -Infinity;
    return s.map((p) => {
      n++;
      const q = { t: Number(p.t), lat: Number(p.lat), lon: Number(p.lon), acc: Number(p.acc) };
      if (!coordonneeValide(q.lat, q.lon) || !Number.isFinite(q.t) || !Number.isFinite(q.acc)) throw new Error('Point GPS invalide.');
      if (q.t < debut - 1000 || q.t > fin + 1000 || q.t <= tPrec) throw new Error('Point GPS hors de la sortie ou dans le désordre.');
      tPrec = q.t;
      if (Number.isFinite(Number(p.alt))) q.alt = Number(p.alt);
      return q;
    });
  }).filter((s) => s.length);
  if (n > MAX_POINTS) throw new Error('Trace trop longue.');
  const plages = (l) => (Array.isArray(l) ? l : []).slice(0, 500).map((x) => {
    const a = Number(x.debut), b = Number(x.fin ?? fin);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || a < debut - 1000 || b > fin + 1000) throw new Error('Plage horaire invalide.');
    return { debut: a, fin: b, raison: typeof x.raison === 'string' ? x.raison.slice(0, 20) : undefined, ecartM: Number.isFinite(Number(x.ecartM)) ? Number(x.ecartM) : undefined, auto: x.auto === true ? true : undefined };
  });
  const tours = (Array.isArray(o.tours) ? o.tours : []).slice(0, 500).map((x) => ({
    t: Number(x.t), distanceM: x.distanceM == null ? null : Number(x.distanceM), dureeMs: Number(x.dureeMs),
  })).filter((x) => Number.isFinite(x.t) && Number.isFinite(x.dureeMs));
  const gps = o.gps !== false && !!sportDe(o.sport).gps;
  const rejets = { precision: Math.max(0, Number(o.rejets?.precision) || 0), saut: Math.max(0, Number(o.rejets?.saut) || 0), filtre: Math.max(0, Number(o.rejets?.filtre) || 0) };
  const fcBrut = Array.isArray(o.fc) ? o.fc : [];
  if (fcBrut.length > MAX_POINTS) throw new Error('Série de fréquence cardiaque trop longue.');
  let tFc = -Infinity;
  const fc = fcBrut.map((x) => {
    const t = Number(x?.[0]), b = Number(x?.[1]);
    if (!Number.isFinite(t) || !(b >= FC_MIN && b <= FC_MAX) || t < debut - 1000 || t > fin + 1000 || t <= tFc) throw new Error('Mesure de fréquence cardiaque invalide.');
    tFc = t;
    return [t, Math.round(b)];
  });
  return {
    v: 1, sport: o.sport, gps, debut, fin, etat: 'termine', segments: gps ? segments : [],
    pauses: plages(o.pauses), tours, lacunes: plages(o.lacunes), interruptions: plages(o.interruptions), fc,
    rejets, candidats: [], dernierBonT: null, dernierFix: null,
  };
}
