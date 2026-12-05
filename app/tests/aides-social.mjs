// Outils communs des tests sociaux (partage, messagerie, fil, signalements) : serveur local, clients HTTP avec cookie,
// comptes fictifs (domaine exemple.test), trace synthétique. Aucun appel externe.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerApp } from '../server/app.mjs';
import { courseFictive } from './aides.mjs';

export async function demarrerApp(env = {}, options = {}) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'runax-soc-'));
  const app = creerApp({ env: { RUNAX_DONNEES: dossier, RUNAX_DOMAINE_TEST: 'exemple.test', ...env }, journal: { log: () => {}, error: () => {} }, ...options });
  await new Promise((ok) => app.serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.serveur.address().port}`;
  function client() {
    let cookie = '';
    const req = async (methode, chemin, corps, { sansCookie = false } = {}) => {
      const h = { 'X-Runax': '1', 'Content-Type': 'application/json' };
      if (cookie && !sansCookie) h.Cookie = cookie;
      const r = await fetch(base + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
      const sc = r.headers.get('set-cookie'); if (sc && !sansCookie) cookie = sc.split(';')[0];
      const texte = await r.text();
      let json = null; try { json = JSON.parse(texte); } catch { /* corps non JSON */ }
      return { statut: r.status, corps: json, entetes: r.headers };
    };
    return { cookie: () => cookie, get: (c, o) => req('GET', c, undefined, o), post: (c, b, o) => req('POST', c, b ?? {}, o), put: (c, b) => req('PUT', c, b ?? {}), del: (c) => req('DELETE', c) };
  }
  let n = 0;
  async function compte(nom, courriel) {
    const c = client();
    const r = await c.post('/api/inscription', { nom, courriel: courriel || `m${++n}-${Math.random().toString(36).slice(2, 7)}@exemple.test`, motDePasse: 'motdepasse1', conditions: true });
    assert.equal(r.statut, 201, JSON.stringify(r.corps));
    c.id = (await c.get('/api/moi')).corps.id;
    return c;
  }
  /** `a` est suivi par `b` (demande acceptée). */
  async function suivre(b, a) {
    await b.post(`/api/membres/${a.id}/suivre`);
    await a.post(`/api/demandes/${b.id}`, { decision: 'accepter' });
  }
  let graine = 0;
  function trace(extra = {}) {
    const { candidats, dernierBonT, dernierFix, ...t } = courseFictive({ secondes: 900, debut: Date.UTC(2026, 10, 1, 12) + (++graine) * 86400e3, ...extra });
    return t;
  }
  async function sortie(c, { titre = 'Sortie (test)', visibilite = null, series, masquage } = {}) {
    const a = await c.post('/api/activites', { id: crypto.randomUUID(), trace: trace(), titre, source: 'gps', ...(series ? { series } : {}) });
    assert.equal(a.statut, 201, JSON.stringify(a.corps));
    const id = a.corps.id || a.corps.activite?.id;
    if (visibilite) assert.equal((await c.post(`/api/activites/${id}/publication`, { visibilite, ...(masquage !== undefined ? { masquage } : {}) })).statut, 200);
    return id;
  }
  const fermer = () => { app.serveur.closeAllConnections?.(); app.serveur.close(); rmSync(dossier, { recursive: true, force: true }); };
  return { app, base, client, compte, suivre, trace, sortie, fermer };
}
