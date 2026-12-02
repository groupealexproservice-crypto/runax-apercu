// Petits outils HTTP : routage, lecture du corps, cookies, fichiers statiques.

import zlib from 'node:zlib';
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
    routes.push({ methode, re, cles, gestionnaires });
  };
  return {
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

/** Encodage de compression accepté par le client (brotli de préférence, sinon gzip). */
export function choisirEncodage(accepte = '') {
  return /\bbr\b/.test(accepte) ? 'br' : /\bgzip\b/.test(accepte) ? 'gzip' : null;
}
const COMPRESSIBLES = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt']);
const QUALITE_BR = { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } };

export function envoyerJson(res, statut, corps, entetes = {}, accepte = '') {
  const txt = JSON.stringify(corps);
  const enc = txt.length > 1024 ? choisirEncodage(accepte) : null;
  const tete = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...entetes };
  if (!enc) { res.writeHead(statut, tete); res.end(txt); return; }
  const z = enc === 'br' ? zlib.brotliCompressSync(txt, QUALITE_BR) : zlib.gzipSync(txt);
  res.writeHead(statut, { ...tete, 'Content-Encoding': enc, Vary: 'Accept-Encoding', 'Content-Length': z.length });
  res.end(z);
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
  // Validation de cache : un fichier inchangé n'est pas renvoyé (304).
  const etag = `W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const base = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cache, ETag: etag, Vary: 'Accept-Encoding', ...entetes };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, base); res.end(); return true; }
  const enc = COMPRESSIBLES.has(ext) && st.size > 1024 ? choisirEncodage(req.headers['accept-encoding']) : null;
  if (!enc) {
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end(), true;
    createReadStream(cible).pipe(res);
    return true;
  }
  res.writeHead(200, { ...base, 'Content-Encoding': enc });
  if (req.method === 'HEAD') return res.end(), true;
  createReadStream(cible).pipe(enc === 'br' ? zlib.createBrotliCompress(QUALITE_BR) : zlib.createGzip()).pipe(res);
  return true;
}
