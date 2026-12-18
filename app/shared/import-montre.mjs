// Import d'une sortie enregistrée par une montre ou une autre application : FIT, GPX ou TCX.
// Dépôt manuel d'un fichier par l'athlète : aucun compte tiers n'est nécessaire.
// La sortie importée devient une trace BENEX ATHLETIC ordinaire, recalculée et vérifiée par le serveur.

import { estFit, lireFit, sportDepuisFit } from './fit.mjs';
import { lireGpx } from './gpx.mjs';
import { coordonneeValide } from './geo.mjs';
import { sport as sportDe } from './sports.mjs';

const MAX_POINTS = 60000;
const MAX_TEXTE = 16 * 1024 * 1024;
export const FORMATS_ACCEPTES = '.fit,.gpx,.tcx,application/gpx+xml,application/vnd.garmin.tcx+xml';

const SPORTS_TCX = { running: 'course', biking: 'velo', walking: 'marche', hiking: 'randonnee' };

/** Lecture tolérante d'un TCX (Garmin Training Center) : points horodatés, position, altitude, FC. */
export function lireTcx(texte) {
  if (typeof texte !== 'string' || !/<TrainingCenterDatabase/i.test(texte)) throw new Error('Ce fichier n’est pas un fichier TCX.');
  if (texte.length > MAX_TEXTE) throw new Error('Fichier trop volumineux (16 Mo au plus).');
  const sp = (texte.match(/<Activity\b[^>]*Sport\s*=\s*"([^"]+)"/i) || [])[1];
  const segments = [], fc = [];
  for (const piste of texte.match(/<Track>[\s\S]*?<\/Track>/g) || []) {
    const pts = [];
    for (const m of piste.matchAll(/<Trackpoint>([\s\S]*?)<\/Trackpoint>/g)) {
      const c = m[1];
      const t = Date.parse((c.match(/<Time>([^<]+)<\/Time>/) || [])[1]);
      if (!Number.isFinite(t)) continue;
      const b = Number((c.match(/<HeartRateBpm[^>]*>\s*<Value>(\d+)<\/Value>/) || [])[1]);
      if (b >= 25 && b <= 250) fc.push([t, b]);
      const lat = Number((c.match(/<LatitudeDegrees>([^<]+)</) || [])[1]);
      const lon = Number((c.match(/<LongitudeDegrees>([^<]+)</) || [])[1]);
      if (!coordonneeValide(lat, lon) || (lat === 0 && lon === 0)) continue;
      const p = { t, lat, lon };
      const alt = Number((c.match(/<AltitudeMeters>([^<]+)</) || [])[1]);
      if (Number.isFinite(alt)) p.alt = alt;
      pts.push(p);
    }
    if (pts.length) segments.push(pts);
  }
  if (!segments.length && !fc.length) throw new Error('Aucun point horodaté dans ce fichier TCX.');
  return { sport: SPORTS_TCX[String(sp || '').toLowerCase()] || null, segments, fc };
}

const estTexte = (o, motif) => motif.test(new TextDecoder('utf-8', { fatal: false }).decode(o.subarray(0, 4096)));

/**
 * Lit un fichier de montre (Uint8Array ou ArrayBuffer) et renvoie une forme commune :
 * { format: 'fit'|'gpx'|'tcx', nom, sport (BENEX ATHLETIC ou null), segments [[{t, lat, lon, alt?}]], fc [[t, bpm]], pauses [{debut, fin}] }.
 */
export function lireFichierMontre(entree, nomFichier = '') {
  const o = entree instanceof Uint8Array ? entree : new Uint8Array(entree);
  if (o.length > MAX_TEXTE) throw new Error('Fichier trop volumineux (16 Mo au plus).');
  if (estFit(o)) {
    const f = lireFit(o);
    // Pauses du chrono de la montre : arrêt puis départ.
    const pauses = [];
    let arret = null;
    for (const e of [...f.evenements].sort((a, b) => a.t - b.t)) {
      if (e.type === 'arret' && arret == null) arret = e.t;
      else if (e.type === 'depart' && arret != null) { if (e.t > arret) pauses.push({ debut: arret, fin: e.t }); arret = null; }
    }
    const segments = [];
    let seg = [];
    for (const p of f.points) {
      if (p.lat == null || !coordonneeValide(p.lat, p.lon) || (p.lat === 0 && p.lon === 0)) continue;
      if (seg.length && pauses.some((x) => seg[seg.length - 1].t <= x.debut && p.t >= x.fin)) { segments.push(seg); seg = []; }
      const q = { t: p.t, lat: Math.round(p.lat * 1e7) / 1e7, lon: Math.round(p.lon * 1e7) / 1e7 };
      if (p.alt != null) q.alt = p.alt;
      seg.push(q);
    }
    if (seg.length) segments.push(seg);
    const fc = f.points.filter((p) => p.fc >= 25 && p.fc <= 250).map((p) => [p.t, p.fc]);
    return { format: 'fit', nom: null, sport: sportDepuisFit(f.sport, f.sousSport), segments, fc, pauses, appareil: f.fabricant };
  }
  const texte = new TextDecoder('utf-8').decode(o);
  if (estTexte(o, /<TrainingCenterDatabase/i) || /\.tcx$/i.test(nomFichier)) {
    const t = lireTcx(texte);
    return { format: 'tcx', nom: null, ...t, pauses: [] };
  }
  if (estTexte(o, /<gpx/i) || /\.gpx$/i.test(nomFichier)) {
    const g = lireGpx(texte);
    const segments = g.segments.map((s) => s.filter((p) => Number.isFinite(p.t)).map(({ fc, ...p }) => p)).filter((s) => s.length);
    const fc = g.segments.flat().filter((p) => Number.isFinite(p.t) && p.fc).map((p) => [p.t, p.fc]);
    const total = g.segments.reduce((s, x) => s + x.length, 0);
    if (segments.reduce((s, x) => s + x.length, 0) < Math.max(2, total * 0.9)) throw new Error('Ce fichier n’a pas d’horodatage : il ne peut pas être importé comme sortie.');
    return { format: 'gpx', nom: g.nom, sport: null, segments, fc, pauses: [] };
  }
  throw new Error('Format non reconnu : BENEX ATHLETIC accepte les fichiers FIT, GPX et TCX exportés par une montre ou une application.');
}

function reduire(liste, max) {
  if (liste.length <= max) return liste;
  const pas = liste.length / max;
  const out = [];
  for (let i = 0; i < max; i++) out.push(liste[Math.floor(i * pas)]);
  return out;
}

/** Convertit un fichier lu en trace BENEX ATHLETIC terminée (le serveur la revalide et recalcule le résumé). */
export function versTraceImport(f, sportId) {
  const sp = sportDe(sportId);
  if (!sp) throw new Error('Choisis le sport de cette sortie.');
  const gps = !!sp.gps && f.segments.some((s) => s.length >= 2);
  // Points triés, sans doublon d'horodatage, dans l'ordre des segments.
  let segments = f.segments.map((s) => {
    const tri = [...s].sort((a, b) => a.t - b.t);
    return tri.filter((p, i) => i === 0 || p.t > tri[i - 1].t).map((p) => ({ ...p, acc: 5 }));
  }).filter((s) => s.length).sort((a, b) => a[0].t - b[0].t);
  for (let i = 1; i < segments.length; i++) {
    const der = segments[i - 1][segments[i - 1].length - 1].t;
    segments[i] = segments[i].filter((p) => p.t > der);
  }
  segments = segments.filter((s) => s.length);
  const total = segments.reduce((s, x) => s + x.length, 0);
  if (total > MAX_POINTS) segments = segments.map((s) => reduire(s, Math.max(2, Math.floor(s.length * MAX_POINTS / total) - 1)));
  let fc = [...(f.fc || [])].sort((a, b) => a[0] - b[0]).filter((x, i, l) => i === 0 || x[0] > l[i - 1][0]);
  fc = reduire(fc, MAX_POINTS);
  const temps = [...(gps ? segments.flat().map((p) => p.t) : []), ...fc.map((x) => x[0])];
  if (temps.length < 2) throw new Error(gps ? 'Pas assez de points horodatés pour importer cette sortie.' : 'Ce fichier ne contient ni trace GPS ni mesures horodatées utilisables.');
  const debut = Math.min(...temps), fin = Math.max(...temps);
  const pauses = [];
  for (const p of [...(f.pauses || [])].sort((a, b) => a.debut - b.debut)) {
    const a = Math.max(debut, p.debut), b = Math.min(fin, p.fin);
    if (b > a && (!pauses.length || a >= pauses[pauses.length - 1].fin)) pauses.push({ debut: a, fin: b });
  }
  return {
    v: 1, sport: sportId, gps, debut, fin, etat: 'termine', segments: gps ? segments : [],
    pauses, tours: [], lacunes: [], interruptions: [], fc, rejets: { precision: 0, saut: 0, filtre: 0 },
  };
}
