// Serveur BENEX ATHLETIC : API JSON et fichiers de l'application web.

import { createServer } from 'node:http';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { lireConfig, origineTuiles, RACINE, VERSION } from './config.mjs';
import { ouvrirBase } from './db.mjs';
import { creerCourrier } from './courriel.mjs';
import { creerRouteur, erreur, ErreurHttp, envoyerJson, lireCookies, servirFichier } from './http.mjs';
import { empreinte, nouveauJeton } from './securite.mjs';
import { routesCompte } from './routes-compte.mjs';
import { routesActivites } from './routes-activites.mjs';
import { routesCommunaute } from './routes-communaute.mjs';
import { routesEntrainement } from './routes-entrainement.mjs';
import { routesBoutique } from './routes-boutique.mjs';
import { routesSocial } from './routes-social.mjs';
import { routesPartage } from './routes-partage.mjs';
import { routesPlan } from './routes-plan.mjs';
import { routesAssistant } from './routes-assistant.mjs';
import { routesReseau, routesDirect } from './routes-reseau.mjs';
import { routesPaiement } from './routes-paiement.mjs';
import { routesCompetition } from './routes-competition.mjs';
import { routesConnexions } from './routes-connexions.mjs';
import { routesConsentements } from './routes-consentements.mjs';
import { routesGarmin } from './routes-garmin.mjs';
import { routesEssais } from './routes-essais.mjs';

const COOKIE_ANCIEN = 'runax_session';
// Sessions : expiration absolue de 30 jours depuis l'ouverture, et 14 jours sans utilisation.
export const SESSION_ABSOLUE_MS = 30 * 24 * 3600e3;
export const SESSION_INACTIVITE_MS = 14 * 24 * 3600e3;
const SESSION_MS = SESSION_ABSOLUE_MS;

export function creerApp({ env = process.env, journal = console, horloge = null } = {}) {
  const conf = lireConfig(env);
  const base = ouvrirBase(conf.dossierDonnees);
  const envoyerCourriel = creerCourrier(conf, journal);
  const dossierWeb = path.join(RACINE, 'web');
  const dossierShared = path.join(RACINE, 'shared');
  const dossierPhotos = path.join(conf.dossierDonnees, 'photos');

  // Cookie à préfixe __Host- (Secure, Path=/, sans Domain : non écrasable par un sous-domaine) dès que HTTPS est exigé.
  const COOKIE = conf.cookieSecurise ? '__Host-runax_session' : COOKIE_ANCIEN;
  // Styles : les navigateurs récents suivent style-src-elem / style-src-attr (CSP3).
  // - éléments <style> : 'self' seulement (pas d'injection de feuille inline) ;
  // - attributs style= et element.style : encore 'unsafe-inline' (Leaflet et styles dynamiques du thème) ;
  // - style-src garde 'unsafe-inline' en repli pour les navigateurs qui ignorent les directives CSP3.
  // Retirer complètement unsafe-inline exigera de classer les styles dynamiques et un Leaflet compatible.
  const csp = [
    "default-src 'self'", `img-src 'self' data: blob: ${origineTuiles(conf.carte.tuiles)} https://cdn.shopify.com`,
    "style-src 'self' 'unsafe-inline'", "style-src-elem 'self'", "style-src-attr 'unsafe-inline'",
    "script-src 'self'", "connect-src 'self'", "font-src 'self'",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
  ].join('; ');
  const entetesSecurite = {
    'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=()', 'X-Frame-Options': 'DENY',
    // HSTS seulement derrière HTTPS (RUNAX_COOKIE_SECURE=1) : en local, il bloquerait http://localhost.
    ...(conf.cookieSecurise ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  };

  // --- Outils partagés par les routes ------------------------------------
  const h = {
    conf, base, envoyerCourriel, dossierPhotos, journal,
    id: () => randomUUID(),
    maintenant: () => (horloge ? horloge() : Date.now()),
    role(courriel) {
      const c = courriel.toLowerCase();
      return conf.admins.includes(c) ? 'admin' : conf.coachs.includes(c) ? 'coach' : 'membre';
    },
    estTest: (courriel) => courriel.toLowerCase().endsWith(`@${conf.domaineTest}`),
    exigerConnexion(ctx) {
      if (!ctx.utilisateur) throw erreur(401, 'non_connecte', 'Connecte-toi pour continuer.');
      return ctx.utilisateur;
    },
    exigerRole(ctx, ...roles) {
      const u = h.exigerConnexion(ctx);
      if (!roles.includes(u.role)) throw erreur(403, 'interdit', 'Cette action est réservée à l’équipe BENEX ATHLETIC.');
      return u;
    },
    statutClub(uid) {
      return base.get('SELECT statut FROM club WHERE utilisateur_id = ?', uid)?.statut || null;
    },
    auteur(uid) {
      const u = base.get('SELECT id, nom, courriel, photo, profil FROM utilisateurs WHERE id = ?', uid);
      if (!u) return { id: uid, nom: 'Compte supprimé', initiale: '?', photo: false, test: false };
      return { id: u.id, nom: u.nom, initiale: u.nom.trim()[0]?.toUpperCase() || '?', photo: !!u.photo, test: h.estTest(u.courriel), public: JSON.parse(u.profil).profilPublic === true };
    },
    bloque(a, b) {
      return !!base.get('SELECT 1 FROM blocages WHERE (bloqueur_id = ? AND bloque_id = ?) OR (bloqueur_id = ? AND bloque_id = ?)', a, b, b, a);
    },
    suit(suiveur, suivi) {
      return !!base.get("SELECT 1 FROM abonnements WHERE suiveur_id = ? AND suivi_id = ? AND statut = 'accepte'", suiveur, suivi);
    },
    profilDe(uid) {
      const u = base.get('SELECT courriel, profil FROM utilisateurs WHERE id = ?', uid);
      return u ? { courriel: u.courriel, test: h.estTest(u.courriel), ...JSON.parse(u.profil) } : null;
    },
    /** Deux comptes peuvent-ils interagir ? (même univers test/réel, aucun blocage) */
    compatibles(ctx, uid) {
      const p = h.profilDe(uid);
      return !!p && p.test === ctx.utilisateur.test && !h.bloque(ctx.utilisateur.id, uid);
    },
    /**
     * Règles de visibilité d'une sortie pour la personne connectée.
     * Un profil privé ne peut pas montrer une sortie à « tous les membres » : elle est limitée à ses abonnés.
     */
    peutVoir(ctx, act) {
      const u = ctx.utilisateur;
      if (!u) return false;
      if (act.utilisateur_id === u.id) return true;
      if (act.visibilite === 'prive' || !h.compatibles(ctx, act.utilisateur_id)) return false;
      let vis = act.visibilite;
      if (vis === 'membres' && h.profilDe(act.utilisateur_id).profilPublic !== true) vis = 'abonnes';
      if (vis === 'membres') return true;
      if (vis === 'abonnes') return h.suit(u.id, act.utilisateur_id);
      if (vis === 'club') return h.statutClub(u.id) === 'membre' && h.statutClub(act.utilisateur_id) === 'membre';
      return false;
    },
    notifier(uid, type, texte, lien, acteurId) {
      if (acteurId && (acteurId === uid || h.bloque(uid, acteurId))) return;
      base.run('INSERT INTO notifications (id, utilisateur_id, type, texte, lien, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
        randomUUID(), uid, type, texte.slice(0, 200), lien || null, Date.now());
    },
    ouvrirSession(ctx, uid, libelle) {
      const jeton = ctx.nouveauJeton();
      base.run('INSERT INTO sessions (empreinte, utilisateur_id, libelle, cree_le, vu_le) VALUES (?, ?, ?, ?, ?)',
        empreinte(jeton), uid, libelle, Date.now(), Date.now());
      ctx.entetes['Set-Cookie'] = cookieSession(jeton, SESSION_MS / 1000);
      return jeton;
    },
    fermerSession(ctx) {
      if (ctx.session) base.run('DELETE FROM sessions WHERE empreinte = ?', ctx.session);
      ctx.entetes['Set-Cookie'] = [cookieSession('', 0), ...(COOKIE !== COOKIE_ANCIEN ? [`${COOKIE_ANCIEN}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`] : [])];
    },
  };

  function cookieSession(valeur, maxAge) {
    return `${COOKIE}=${valeur}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${conf.cookieSecurise ? '; Secure' : ''}`;
  }

  const r = creerRouteur();
  r.get('/api/config', (ctx) => ({
    version: VERSION,
    carte: conf.carte,
    courriel: conf.courriel.mode,
    contact: conf.contact,
    stravaClub: conf.stravaClub || null,
    boutique: conf.boutiqueActive ? { domaine: conf.boutique.domaine || null, produits: !!(conf.boutique.domaine && conf.boutique.jeton) } : null,
    offres: conf.production ? conf.offres.filter(o => o.formule === 'personnalise') : conf.offres,
    mentionTaxes: conf.mentionTaxes,
    paiement: {
      actif: !!(conf.paiement.secretShopify && Object.values(conf.paiement.skus).some(Boolean)),
      liens: Object.fromEntries(Object.entries(conf.paiement.liens).filter(([id, url]) =>
        (!conf.production || id === 'personnalise') && url && conf.paiement.secretShopify && conf.paiement.skus[id])),
    },
    connexions: Object.fromEntries(Object.entries(conf.connexions.fournisseurs).map(([id, f]) => [id, !!(conf.connexions.cle && f.clientId && f.secret)])),
    coachNom: conf.coachNom,
    assistant: conf.ia.cle ? 'ia' : 'regles',
    domaineTest: conf.domaineTest,
  }));
  routesCompte(r, h);
  routesPlan(r, h);
  routesAssistant(r, h);
  routesReseau(r, h);
  routesDirect(r, h);
  routesPaiement(r, h);
  routesCompetition(r, h);
  routesConnexions(r, h);
  routesConsentements(r, h);
  // Garmin Connect : ne s'enregistre que si RUNAX_GARMIN_ACTIF=1 et les identifiants existent (après approbation).
  routesGarmin(r, h, env);
  routesEssais(r, h);
  routesActivites(r, h);
  routesCommunaute(r, h);
  routesEntrainement(r, h);
  if (conf.boutiqueActive) routesBoutique(r, h);
  routesSocial(r, h);
  routesPartage(r, h);

  function lireSession(req) {
    const auth = req.headers.authorization || '';
    const jeton = auth.startsWith('Bearer ') ? auth.slice(7) : (lireCookies(req)[COOKIE] || lireCookies(req)[COOKIE_ANCIEN]);
    if (!jeton) return null;
    const e = empreinte(jeton);
    const s = base.get('SELECT s.empreinte, s.vu_le, s.cree_le AS session_cree_le, u.* FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id WHERE s.empreinte = ?', e);
    if (!s) return null;
    if (conf.totp.has(s.courriel) && !base.get('SELECT 1 FROM sessions_mfa WHERE session_id = ?', e)) return null;
    if (conf.production && !s.courriel_verifie) return null;
    if (Date.now() - s.vu_le > SESSION_INACTIVITE_MS || Date.now() - s.session_cree_le > SESSION_ABSOLUE_MS) {
      base.run('DELETE FROM sessions WHERE empreinte = ?', e); // session périmée : supprimée, le jeton ne revient jamais
      return null;
    }
    if (Date.now() - s.vu_le > 3600e3) base.run('UPDATE sessions SET vu_le = ? WHERE empreinte = ?', Date.now(), e);
    return {
      session: e,
      utilisateur: {
        id: s.id, nom: s.nom, courriel: s.courriel, courrielVerifie: !!s.courriel_verifie, profil: JSON.parse(s.profil),
        photo: !!s.photo, role: h.role(s.courriel), test: h.estTest(s.courriel), mdp: s.mdp,
      },
    };
  }

  async function traiter(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const origine = req.headers.origin;
    const entetesCors = {};
    if (origine && conf.originesApp.includes(origine.toLowerCase())) {
      Object.assign(entetesCors, {
        'Access-Control-Allow-Origin': origine, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Runax', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
      });
      if (req.method === 'OPTIONS') { res.writeHead(204, entetesCors); return res.end(); }
    }

    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      let ok;
      if (url.pathname.startsWith('/shared/')) ok = servirFichier(req, res, dossierShared, url.pathname.slice(8), entetesSecurite);
      else ok = servirFichier(req, res, dossierWeb, url.pathname === '/' ? 'index.html' : url.pathname.slice(1), entetesSecurite);
      if (!ok) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...entetesSecurite }); res.end('Introuvable'); }
      return;
    }

    const ctx = { req, res, url, entetes: { ...entetesSecurite, ...entetesCors }, params: {}, nouveauJeton: undefined };
    try {
      // Protection contre les requêtes intersites : toute écriture exige l'en-tête X-Runax.
      // Webhooks signés et API partenaires (jeton) n'envoient pas l'en-tête de l'application.
      if (req.method !== 'GET' && req.headers['x-runax'] !== '1' && !/^\/api\/(webhooks|partenaires)\//.test(url.pathname)) throw erreur(403, 'entete_manquant', 'Requête refusée.');
      const route = r.trouver(req.method, url.pathname);
      if (!route) throw erreur(404, 'introuvable', 'Adresse inconnue.');
      if (route === 'methode') throw erreur(405, 'methode', 'Méthode non permise.');
      ctx.params = route.params;
      const s = lireSession(req);
      ctx.session = s?.session || null;
      ctx.utilisateur = s?.utilisateur || null;
      ctx.nouveauJeton = nouveauJeton;
      let resultat;
      for (const g of route.gestionnaires) resultat = await g(ctx);
      if (ctx.fini) return;
      envoyerJson(res, ctx.statut || 200, resultat ?? { ok: true }, ctx.entetes);
    } catch (e) {
      if (e instanceof ErreurHttp) {
        envoyerJson(res, e.statut, { erreur: e.code, message: e.message, details: e.details }, ctx.entetes);
      } else {
        journal.error('[erreur serveur]', e);
        envoyerJson(res, 500, { erreur: 'serveur', message: 'Erreur du serveur. Réessaie dans un instant.' }, ctx.entetes);
      }
    }
  }

  const serveur = createServer((req, res) => { traiter(req, res); });
  return { serveur, conf, base, routes: () => r.lister(), fermer: () => new Promise((ok) => { serveur.close(() => { base.fermer(); ok(); }); }) };
}
