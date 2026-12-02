// Image de partage d'une sortie (1080 × 1350, format Instagram), dessinée dans le navigateur :
// dégradé RUNAX, forme du tracé (début et fin masqués comme dans le fil), titre, date et chiffres.
// Aucune carte ni nom de rue ; rien n'est envoyé à un serveur.

import { masquer } from '../../shared/confidentialite.mjs';
import { sport as sportDe } from '../../shared/sports.mjs';
import * as F from '../../shared/format.mjs';

const L = 1080, H = 1350;

function chargerImage(src) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

function lignes(ctx, texte, largeurMax, max = 2) {
  const mots = String(texte).split(/\s+/);
  const out = [];
  let l = '';
  for (const m of mots) {
    const essai = l ? `${l} ${m}` : m;
    if (ctx.measureText(essai).width > largeurMax && l) { out.push(l); l = m; } else l = essai;
  }
  if (l) out.push(l);
  if (out.length > max) { out.length = max; out[max - 1] = `${out[max - 1].replace(/\s*\S*$/, '')} …`; }
  return out;
}

export async function creerImageSortie(a, { unites = 'km' } = {}) {
  const c = document.createElement('canvas');
  c.width = L; c.height = H;
  const x = c.getContext('2d');
  await document.fonts?.load?.('900 64px Inter').catch(() => {});
  // Fond : dégradé d'aube et courbes de niveau.
  const g = x.createLinearGradient(0, 0, L, H);
  g.addColorStop(0, '#ff8a4c'); g.addColorStop(0.5, '#ff4f86'); g.addColorStop(1, '#6d4ae0');
  x.fillStyle = g; x.fillRect(0, 0, L, H);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2;
  for (let k = 0; k < 9; k++) {
    x.beginPath(); x.moveTo(-40, 260 + k * 120);
    x.bezierCurveTo(300, 140 + k * 120, 620, 380 + k * 120, 1120, 200 + k * 120); x.stroke();
  }
  // Logo.
  const logo = await chargerImage('img/logo-craie.svg');
  if (logo) x.drawImage(logo, 72, 64, 260, 65);
  x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '600 34px Inter, sans-serif'; x.textAlign = 'right';
  x.fillText(F.dateLongue(a.debut), L - 72, 108);
  x.textAlign = 'left';
  // Tracé (masqué au départ et à l'arrivée).
  const segs = masquer(a.trace?.segments || [], Math.max(200, a.masquage || 0)).filter((s) => s.length > 1);
  const pts = segs.flat();
  if (pts.length > 1) {
    let s = 90, n = -90, o = 180, e = -180;
    for (const p of pts) { s = Math.min(s, p.lat); n = Math.max(n, p.lat); o = Math.min(o, p.lon); e = Math.max(e, p.lon); }
    const k = Math.cos(((s + n) / 2) * Math.PI / 180);
    const w = Math.max((e - o) * k, 1e-6), h = Math.max(n - s, 1e-6);
    const zone = { x: 110, y: 190, l: L - 220, h: 600 };
    const f = Math.min(zone.l / w, zone.h / h);
    const ox = zone.x + (zone.l - w * f) / 2, oy = zone.y + (zone.h - h * f) / 2;
    const proj = (p) => [ox + (p.lon - o) * k * f, oy + (n - p.lat) * f];
    x.lineJoin = 'round'; x.lineCap = 'round';
    for (const [largeur, couleur] of [[22, 'rgba(40,10,60,.25)'], [12, '#ffffff']]) {
      x.strokeStyle = couleur; x.lineWidth = largeur;
      for (const seg of segs) { x.beginPath(); seg.forEach((p, i) => { const [px, py] = proj(p); if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.stroke(); }
    }
  }
  // Titre et chiffres.
  const r = a.resume || {};
  const sp = sportDe(a.sport);
  x.fillStyle = '#fff'; x.font = '900 74px Inter, sans-serif';
  lignes(x, a.titre || 'Sortie', L - 144).forEach((l, i) => x.fillText(l, 72, 900 + i * 84));
  const chiffres = [
    r.distanceM != null ? ['Distance', F.distanceValeur(r.distanceM, unites), F.uniteDistance(unites)] : null,
    ['Temps', F.duree(r.dureeMs || 0), ''],
    r.distanceM ? (sp?.mesure === 'vitesse' ? ['Vitesse', F.vitesse(r.allureSecKm, unites).replace(/\s*km\/h|\s*mi\/h/, ''), unites === 'mi' ? 'mi/h' : 'km/h'] : ['Allure', F.allure(r.allureSecKm, unites).replace(/\s*\/(km|mi)$/, ''), unites === 'mi' ? '/mi' : '/km']) : null,
  ].filter(Boolean);
  const colonne = (L - 144) / chiffres.length;
  chiffres.forEach(([lib, val, unite], i) => {
    const cx = 72 + i * colonne;
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '700 32px Inter, sans-serif'; x.fillText(lib.toUpperCase(), cx, 1110);
    x.fillStyle = '#fff'; x.font = '900 78px Inter, sans-serif'; x.fillText(val, cx, 1195);
    if (unite) { const lv = x.measureText(val).width; x.font = '700 34px Inter, sans-serif'; x.fillText(unite, cx + lv + 8, 1195); }
  });
  x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '600 30px Inter, sans-serif';
  x.fillText('Enregistré avec RUNAX', 72, H - 72);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
