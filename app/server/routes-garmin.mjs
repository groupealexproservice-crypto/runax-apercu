// Garmin Connect (programme développeur, accès « Starter Business ») : PRÉPARÉ, DÉSACTIVÉ PAR DÉFAUT.
//
// Pourquoi désactivé : l'API Garmin exige que l'entreprise soit acceptée au Garmin Connect Developer
// Program et signe son accord de licence. Tant que ce n'est pas fait, aucun identifiant n'existe et
// ce module ne s'enregistre pas (aucune route, rien dans /api/connexions).
// Activation (après approbation, par l'exploitant) : RUNAX_GARMIN_ACTIF=1, GARMIN_CLIENT_ID,
// GARMIN_CLIENT_SECRET, RUNAX_CLE_CHIFFREMENT (jetons chiffrés en base).
//
// Ce qui est fait : connexion OAuth 2.0 avec PKCE (S256) selon la spécification publique de Garmin
// (« OAuth2.0 PKCE Specification », portail développeur), jetons chiffrés, déconnexion, et conversion
// d'un fichier FIT d'activité en sortie BENEX ATHLETIC privée (même lecteur que l'import manuel).
// Ce qui reste à brancher après approbation : la réception « push » des activités (le format exact des
// notifications est fourni dans la documentation du portail, accessible seulement aux comptes acceptés).

import { randomBytes, createHash } from 'node:crypto';
import { erreur } from './http.mjs';
import { empreinte } from './securite.mjs';
import { chiffrer, dechiffrer } from './chiffrement.mjs';
import { lireFichierMontre, versTraceImport } from '../shared/import-montre.mjs';
import { validerTrace, resumer } from '../shared/track.mjs';
import { dateDansFuseau } from '../shared/replanification.mjs';

export function configGarmin(env, cle) {
  const base = (env.RUNAX_GARMIN_BASE || '').replace(/\/$/, '');
  return {
    actif: env.RUNAX_GARMIN_ACTIF === '1' && !!env.GARMIN_CLIENT_ID && !!env.GARMIN_CLIENT_SECRET && !!cle,
    clientId: env.GARMIN_CLIENT_ID || '', secret: env.GARMIN_CLIENT_SECRET || '',
    auth: base ? `${base}/oauth2Confirm` : 'https://connect.garmin.com/oauth2Confirm',
    jeton: base ? `${base}/di-oauth2-service/oauth/token` : 'https://connectapi.garmin.com/di-oauth2-service/oauth/token',
  };
}

/** Paire PKCE : vérificateur aléatoire (43 à 128 caractères) et défi S256 = base64url(sha256(vérificateur)). */
export function pairePkce() {
  const verificateur = randomBytes(48).toString('base64url');
  return { verificateur, defi: defiPkce(verificateur) };
}
export function defiPkce(verificateur) {
  return createHash('sha256').update(verificateur).digest('base64url');
}

/** Transforme un fichier FIT d'activité reçu de Garmin en sortie privée (FC seulement avec consentement). */
export function insererFitGarmin(base, uid, octets, { idExterne, avecFc, fuseau = 'America/Toronto' }) {
  const lu = lireFichierMontre(octets, 'garmin.fit');
  const trace = validerTrace(versTraceImport(lu, lu.sport || 'course'));
  if (!avecFc) trace.fc = [];
  const texte = JSON.stringify(trace);
  const emp = empreinte(`garmin:${idExterne}`);
  if (base.get('SELECT 1 FROM activites WHERE utilisateur_id = ? AND empreinte = ?', uid, emp)) return 'deja';
  const id = randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  base.run(`INSERT INTO activites (id, utilisateur_id, sport, titre, debut, jour, visibilite, masquage, source, resume, trace, empreinte, cree_le, carte_visible, graine_masque)
    VALUES (?, ?, ?, ?, ?, ?, 'prive', 200, 'garmin', ?, ?, ?, ?, 1, ?)`,
  id, uid, trace.sport, 'Sortie Garmin', trace.debut, dateDansFuseau(trace.debut, fuseau), JSON.stringify(resumer(trace)), texte, emp, Date.now(), randomBytes(16).toString('hex'));
  return id;
}

export function routesGarmin(r, h, env = {}) {
  const { base, conf } = h;
  const G = configGarmin(env, conf.connexions.cle);
  if (!G.actif) return false;
  const cle = conf.connexions.cle;
  const retour = `${conf.origine}/api/garmin/retour`;

  r.post('/api/garmin/debut', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const etat = randomBytes(24).toString('base64url');
    const { verificateur, defi } = pairePkce();
    base.run('DELETE FROM oauth_etats WHERE expire_le < ?', h.maintenant());
    // Le vérificateur PKCE reste sur le serveur, chiffré ; seul le défi part chez Garmin.
    base.run('INSERT INTO oauth_etats (empreinte, utilisateur_id, fournisseur, expire_le, verificateur) VALUES (?, ?, ?, ?, ?)',
      empreinte(etat), u.id, 'garmin', h.maintenant() + 10 * 60e3, chiffrer(cle, { v: verificateur }));
    const p = new URLSearchParams({ response_type: 'code', client_id: G.clientId, code_challenge: defi, code_challenge_method: 'S256', redirect_uri: retour, state: etat });
    return { url: `${G.auth}?${p}` };
  });

  r.get('/api/garmin/retour', async (ctx) => {
    const aller = (res) => { ctx.fini = true; ctx.res.writeHead(302, { Location: `/#/appareils?connexion=garmin-${res}`, 'Cache-Control': 'no-store' }); ctx.res.end(); };
    const q = ctx.url.searchParams;
    const e = base.get('SELECT * FROM oauth_etats WHERE empreinte = ?', empreinte(q.get('state') || ''));
    if (e) base.run('DELETE FROM oauth_etats WHERE empreinte = ?', e.empreinte);
    if (!e || e.fournisseur !== 'garmin' || e.expire_le < h.maintenant() || !ctx.utilisateur || ctx.utilisateur.id !== e.utilisateur_id) return aller('invalide');
    if (q.get('error') || !q.get('code')) return aller('refus');
    const verificateur = dechiffrer(cle, e.verificateur).v;
    let t;
    try {
      const rep = await fetch(G.jeton, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: G.clientId, client_secret: G.secret, code: q.get('code'), code_verifier: verificateur, redirect_uri: retour }) });
      if (!rep.ok) return aller('erreur');
      t = await rep.json();
    } catch { return aller('erreur'); }
    // Marge de 600 s recommandée par Garmin avant l'expiration du jeton d'accès.
    const jetons = { access: t.access_token, refresh: t.refresh_token, expireLe: h.maintenant() + Math.max(0, (Number(t.expires_in) || 0) - 600) * 1000 };
    base.run(`INSERT INTO connexions (utilisateur_id, fournisseur, jetons, compte, etat, cree_le) VALUES (?, 'garmin', ?, NULL, 'actif', ?)
      ON CONFLICT (utilisateur_id, fournisseur) DO UPDATE SET jetons = excluded.jetons, etat = 'actif'`, e.utilisateur_id, chiffrer(cle, jetons), h.maintenant());
    return aller('ok');
  });

  r.delete('/api/garmin', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run("DELETE FROM connexions WHERE utilisateur_id = ? AND fournisseur = 'garmin'", u.id);
    return { ok: true };
  });

  // Réception « push » des activités : à brancher après approbation, sur le format documenté par Garmin.
  r.post('/api/garmin/push', () => { throw erreur(501, 'non_branche', 'Réception Garmin à brancher après approbation du programme développeur.'); });
  return true;
}
