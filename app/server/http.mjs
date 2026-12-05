// Petits outils HTTP : routage, lecture du corps, cookies, fichiers statiques.

import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';

export class ErreurHttp extends Error {
  constructor(statut, code, message, details) {
    super(message || code);
    this.statut = statut; this.code = code; this.details = details;
  }
}
export const erreur = (statut, code, message, details) => new ErreurHttp(statut, code, message, details);

export function creerRouteur() {
  const routes = [];
  const ajouter = (methode) => (motif, ...gestionnaires) => {
    const cles = [];
    const re = new RegExp(`^${motif.replace(/:(\w+)/g, (_, k) => { cles.push(k); return '([^/]+)'; })}$`);
    routes.push({ methode, motif, re, cles, gestionnaires });
  };
  return {
    lister: () => routes.map((x) => ({ methode: x.methode, motif: x.motif })),
    get: ajouter('GET'), post: ajouter('POST'), put: ajouter('PUT'), patch: ajouter('PATCH'), delete: ajouter('DELETE'),
    trouver(methode, chemin) {
      let cheminConnu = false;
      for (const r of routes) {
        const m = chemin.match(r.re);
        if (!m) continue;
        cheminConnu = true;
        if (r.methode !== methode) continue;
        const params = {};
        r.cles.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { gestionnaires: r.gestionnaires, params };
      }
      return cheminConnu ? 'methode' : null;
    },
  };
}

export async function lireCorps(req, limite) {
  const morceaux = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    if (taille > limite) throw erreur(413, 'trop_volumineux', 'Données trop volumineuses.');
    morceaux.push(m);
  }
  return Buffer.concat(morceaux);
}

export async function lireJson(req, limite = 64 * 1024) {
  const buf = await lireCorps(req, limite);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw erreur(400, 'json_invalide', 'Requête invalide.'); }
}

export function lireCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function envoyerJson(res, statut, corps, entetes = {}) {
  const txt = JSON.stringify(corps);
  res.writeHead(statut, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...entetes });
  res.end(txt);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

/** Sert un fichier d'un dossier, sans jamais sortir de ce dossier. Renvoie false si absent. */
export function servirFichier(req, res, dossier, relatif, entetes = {}) {
  const cible = path.resolve(dossier, `.${path.posix.normalize(`/${relatif}`)}`);
  if (!cible.startsWith(dossier + path.sep) && cible !== dossier) return false;
  let st;
  try { st = statSync(cible); } catch { return false; }
  if (st.isDirectory()) return servirFichier(req, res, dossier, path.posix.join(relatif, 'index.html'), entetes);
  const ext = path.extname(cible).toLowerCase();
  const cache = ext === '.html' || cible.endsWith('sw.js') ? 'no-cache' : 'public, max-age=300';
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': cache, ...entetes });
  if (req.method === 'HEAD') return res.end(), true;
  createReadStream(cible).pipe(res);
  return true;
}
