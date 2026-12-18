// Accès à l'API BENEX ATHLETIC. Toute écriture porte l'en-tête X-Runax (protection intersites).

export class ErreurApi extends Error {
  constructor(statut, code, message, details) { super(message); this.statut = statut; this.code = code; this.details = details; }
}

const BASE = (window.RUNAX_API || '').replace(/\/$/, '');
let jetonNatif = null; // application native : jeton Bearer au lieu du cookie
export function definirJeton(j) { jetonNatif = j; }

export async function api(chemin, { methode = 'GET', corps, brut, type } = {}) {
  const entetes = { 'X-Runax': '1' };
  if (jetonNatif) entetes.Authorization = `Bearer ${jetonNatif}`;
  let body;
  if (brut) { body = brut; entetes['Content-Type'] = type || 'application/octet-stream'; }
  else if (corps !== undefined) { body = JSON.stringify(corps); entetes['Content-Type'] = 'application/json'; }
  let rep;
  try {
    rep = await fetch(BASE + chemin, { method: methode, headers: entetes, body, credentials: 'include' });
  } catch {
    throw new ErreurApi(0, 'hors_ligne', 'Pas de connexion au serveur BENEX ATHLETIC. Vérifie ton réseau.');
  }
  const json = (rep.headers.get('content-type') || '').includes('json') ? await rep.json().catch(() => null) : null;
  if (!rep.ok) throw new ErreurApi(rep.status, json?.erreur || 'erreur', json?.message || `Erreur ${rep.status}`, json?.details);
  return json;
}

export const urlApi = (chemin) => BASE + chemin;
