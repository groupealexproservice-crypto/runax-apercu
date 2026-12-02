// Graphiques en SVG : histogramme et aperçu de tracé. Données réelles uniquement.

import { html as esc } from '../../shared/format.mjs';

/** Histogramme. valeurs : [{ libelle, valeur (nombre ou null), actif }] */
export function histogramme(valeurs, { hauteur = 150, format = (v) => v, unite = '' } = {}) {
  const l = 320, marge = 22, n = valeurs.length;
  const max = Math.max(...valeurs.map((v) => v.valeur || 0), 0);
  const larg = (l - 8) / n;
  const barres = valeurs.map((v, i) => {
    const h = max ? ((v.valeur || 0) / max) * (hauteur - marge - 14) : 0;
    const x = 4 + i * larg + larg * 0.18, w = larg * 0.64, y = hauteur - marge - h;
    // Libellés espacés à partir de la période la plus récente (toujours nommée), sans chevauchement.
    const lib = (n - 1 - i) % Math.ceil(n / 6) === 0 ? `<text x="${x + w / 2}" y="${hauteur - 6}" text-anchor="middle">${esc(v.libelle)}</text>` : '';
    return `<rect class="barre${v.actif ? ' active' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(h, v.valeur ? 2 : 0).toFixed(1)}" rx="3"><title>${esc(v.libelle)} : ${v.valeur == null ? 'aucune mesure' : `${esc(format(v.valeur))} ${unite}`}</title></rect>${lib}`;
  }).join('');
  const titre = max ? `<text x="${l - 2}" y="10" text-anchor="end">max ${esc(format(max))} ${esc(unite)}</text>` : '';
  return `<svg class="graph" viewBox="0 0 ${l} ${hauteur}" role="img" aria-label="Histogramme">${titre}<line class="grille" x1="0" x2="${l}" y1="${hauteur - marge}" y2="${hauteur - marge}"/>${barres}</svg>`;
}

/** Aperçu léger d'un tracé (sans fond de carte) : segments [[ [lat, lon] ]]. */
export function apercuTrace(segments, { couleur = '#2b59ff' } = {}) {
  const pts = segments.flat();
  if (pts.length < 2) return '';
  let s = 90, n = -90, o = 180, e = -180;
  for (const [la, lo] of pts) { s = Math.min(s, la); n = Math.max(n, la); o = Math.min(o, lo); e = Math.max(e, lo); }
  const k = Math.cos(((s + n) / 2) * Math.PI / 180);
  const w = Math.max((e - o) * k, 1e-6), h = Math.max(n - s, 1e-6);
  const L = 200, H = 125, pad = 12;
  const f = Math.min((L - 2 * pad) / w, (H - 2 * pad) / h);
  const ox = (L - w * f) / 2, oy = (H - h * f) / 2;
  const chemin = segments.map((seg) => seg.map(([la, lo], i) => `${i ? 'L' : 'M'}${(ox + (lo - o) * k * f).toFixed(1)},${(oy + (n - la) * f).toFixed(1)}`).join('')).join('');
  return `<svg class="apercu-trace" viewBox="0 0 ${L} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="${chemin}" fill="none" stroke="${couleur}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** Courbe simple (tendance) : points [{ libelle, valeur }] sur une échelle 0..max. */
export function courbe(points, { max = 10, hauteur = 120 } = {}) {
  const l = 320, marge = 20;
  if (!points.length) return '';
  const pas = points.length > 1 ? (l - 20) / (points.length - 1) : 0;
  const xy = points.map((p, i) => [10 + i * pas, hauteur - marge - (p.valeur / max) * (hauteur - marge - 10)]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const ronds = xy.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#ff4d6d"><title>${esc(points[i].libelle)} : ${points[i].valeur}/10</title></circle>`).join('');
  const libs = points.map((p, i) => (i === 0 || i === points.length - 1 ? `<text x="${xy[i][0]}" y="${hauteur - 4}" text-anchor="${i ? 'end' : 'start'}">${esc(p.libelle)}</text>` : '')).join('');
  return `<svg class="graph" viewBox="0 0 ${l} ${hauteur}" role="img" aria-label="Évolution"><line class="grille" x1="0" x2="${l}" y1="${hauteur - marge}" y2="${hauteur - marge}"/><path d="${d}" fill="none" stroke="#ff4d6d" stroke-width="2.5"/>${ronds}${libs}</svg>`;
}
