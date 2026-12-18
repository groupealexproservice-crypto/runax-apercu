// Lecture et écriture de fichiers GPX (format d'échange des montres et applications).
// Lecture volontairement tolérante : <trkpt> avec lat/lon, <time> et <ele> facultatifs.

import { coordonneeValide } from './geo.mjs';

const MAX_OCTETS = 5 * 1024 * 1024;

function attr(tag, nom) {
  const m = tag.match(new RegExp(`\\b${nom}\\s*=\\s*["']([^"']+)["']`));
  return m ? Number(m[1]) : NaN;
}

/** Renvoie { nom, segments: [[{t?, lat, lon, alt?}]] }. Lève une erreur lisible si le fichier n'est pas exploitable. */
export function lireGpx(texte) {
  if (typeof texte !== 'string' || !texte.includes('<gpx')) throw new Error('Ce fichier n’est pas un fichier GPX.');
  if (texte.length > MAX_OCTETS) throw new Error('Fichier trop volumineux (5 Mo au plus).');
  const nom = (texte.match(/<trk>[\s\S]*?<name>([\s\S]*?)<\/name>/) || texte.match(/<name>([\s\S]*?)<\/name>/) || [])[1];
  const segments = [];
  const blocs = texte.match(/<trkseg>[\s\S]*?<\/trkseg>/g) || [];
  for (const bloc of blocs) {
    const pts = [];
    for (const m of bloc.matchAll(/<trkpt\b([^>]*?)(\/>|>([\s\S]*?)<\/trkpt>)/g)) {
      const lat = attr(m[1], 'lat'), lon = attr(m[1], 'lon');
      if (!coordonneeValide(lat, lon)) continue;
      const corps = m[3] || '';
      const p = { lat, lon };
      const t = (corps.match(/<time>([^<]+)<\/time>/) || [])[1];
      if (t && !Number.isNaN(Date.parse(t))) p.t = Date.parse(t);
      const e = Number((corps.match(/<ele>([^<]+)<\/ele>/) || [])[1]);
      if (Number.isFinite(e)) p.alt = e;
      // Fréquence cardiaque des montres (extension Garmin TrackPointExtension : <gpxtpx:hr>, <ns3:hr>…).
      const fc = Number((corps.match(/<(?:[\w-]+:)?hr>\s*(\d+)\s*<\/(?:[\w-]+:)?hr>/) || [])[1]);
      if (fc >= 25 && fc <= 250) p.fc = fc;
      pts.push(p);
    }
    if (pts.length) segments.push(pts);
  }
  const total = segments.reduce((s, x) => s + x.length, 0);
  if (!total) throw new Error('Aucun point de trace trouvé dans ce fichier.');
  if (total > 60000) throw new Error('Trace trop longue (60 000 points au plus).');
  return { nom: nom ? nom.replace(/<!\[CDATA\[|\]\]>/g, '').trim().slice(0, 80) : null, segments };
}

const echapper = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

/** FC la plus proche dans le temps (à 5 s au plus) d'une série [[t, bpm]] triée. */
function fcProche(fc, t) {
  if (!fc?.length || !Number.isFinite(t)) return null;
  let a = 0, b = fc.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (fc[m][0] < t) a = m + 1; else b = m; }
  const c = [fc[a], fc[a - 1]].filter(Boolean).sort((x, y) => Math.abs(x[0] - t) - Math.abs(y[0] - t))[0];
  return c && Math.abs(c[0] - t) <= 5000 ? c[1] : null;
}

/** Écrit un GPX 1.1 à partir des segments d'une sortie (avec la FC en extension Garmin si elle existe). */
export function ecrireGpx({ titre, sport, segments, fc = null }) {
  const ext = (t) => { const b = fcProche(fc, t); return b ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${b}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : ''; };
  const segs = segments.map((seg) => `    <trkseg>\n${seg.map((p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${Number.isFinite(p.alt) ? `<ele>${p.alt}</ele>` : ''}${Number.isFinite(p.t) ? `<time>${new Date(p.t).toISOString()}</time>` : ''}${ext(p.t)}</trkpt>`).join('\n')}\n    </trkseg>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="BENEX ATHLETIC" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <trk>
    <name>${echapper(titre || 'Sortie BENEX ATHLETIC')}</name>
    <type>${echapper(sport || '')}</type>
${segs}
  </trk>
</gpx>
`;
}

/**
 * Convertit un GPX horodaté en trace BENEX ATHLETIC (pour importer une sortie enregistrée par une montre).
 * Sans horodatage, la sortie ne peut pas être importée comme activité.
 */
export function gpxVersTrace(gpx, sportId) {
  const segments = gpx.segments.map((s) => s.filter((p) => Number.isFinite(p.t)).map((p) => ({ ...p, acc: 5 }))).filter((s) => s.length);
  const total = gpx.segments.reduce((s, x) => s + x.length, 0);
  const horo = segments.reduce((s, x) => s + x.length, 0);
  if (horo < total * 0.9 || horo < 2) throw new Error('Ce fichier n’a pas d’horodatage : il ne peut pas être importé comme sortie.');
  for (const s of segments) s.sort((a, b) => a.t - b.t);
  segments.sort((a, b) => a[0].t - b[0].t);
  const debut = segments[0][0].t;
  const der = segments[segments.length - 1];
  return {
    v: 1, sport: sportId, gps: true, debut, fin: der[der.length - 1].t, etat: 'termine', segments,
    pauses: [], tours: [], lacunes: [], interruptions: [], rejets: { precision: 0, saut: 0 },
  };
}
