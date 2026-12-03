// Serveur RUNAX : API JSON et fichiers de l'application web.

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
import { routesPlan } from './routes-plan.mjs';
import { routesAssistant } from './routes-assistant.mjs';
import { routesReseau, routesDirect } from './routes-reseau.mjs';
import { routesPaiement } from './routes-paiement.mjs';
import { routesCompetition } from './routes-competition.mjs';
import { routesConnexions } from './routes-connexions.mjs';
import { routesEssais } from './routes-essais.mjs';
import { routesPush } from './routes-push.mjs';
import { routesTroncons } from './routes-troncons.mjs';
import { routesTableau } from './routes-tableau.mjs';
import { routesMateriel } from './routes-materiel.mjs';
import { routesSeancesPerso } from './routes-seances-perso.mjs';
import { routesNotesCoach } from './routes-notes-coach.mjs';
import { routesPointForme } from './routes-point-forme.mjs';
import { routesModelesCoach } from './routes-modeles-coach.mjs';
import { sauvegarder, derniereSauvegarde } from './sauvegarde.mjs';

const COOKIE = 'runax_session';
const SESSION_MS = 60 * 24 * 3600e3;

export function creerApp({ env = process.env, journal = console, horloge = null } = {}) {
  const DEMARRE_LE = Date.now();
  const compteurs = new Map(); // limites par adresse IP (mémoire du processus)
  const conf = lireConfig(env);
  const base = ouvrirBase(conf.dossierDonnees);
  const envoyerCourriel = creerCourrier(conf, journal);
  const dossierWeb = path.join(RACINE, 'web');
  const dossierShared = path.join(RACINE, 'shared');
  const dossierPhotos = path.join(conf.dossierDonnees, 'photos');

  const csp = [
    "default-src 'self'", `img-src 'self' data: blob: ${origineTuiles(conf.carte.tuiles)} https://cdn.shopify.com`,
    "style-src 'self' 'unsafe-inline'", "script-src 'self'", "connect-src 'self'", "font-src 'self'",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
  ].join('; ');
  const entetesSecurite = {
    'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=()', 'X-Frame-Options': 'DENY',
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
      if (!roles.includes(u.role)) throw erreur(403, 'interdit', 'Cette action est réservée à l’équipe RUNAX.');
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
    /** Adresse du visiteur (premier X-Forwarded-For seulement derrière un proxy de confiance). */
    adresse(ctx) {
      const f = conf.proxyConfiance ? String(ctx.req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
      return f || ctx.req.socket.remoteAddress || 'inconnue';
    },
    /** Limite simple en mémoire : au plus `max` actions par clé sur la fenêtre (ms). */
    limiter(cle, max, fenetreMs, message = 'Trop de demandes : réessaie un peu plus tard.') {
      // Sans proxy de confiance, l'adresse locale peut regrouper tout le monde (proxy non déclaré) : pas de limite.
      if (!conf.proxyConfiance && /:(127\.0\.0\.1|::1)$|^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(cle.split(':').slice(1).join(':'))) return;
      const maintenant = Date.now();
      const l = (compteurs.get(cle) || []).filter((t) => t > maintenant - fenetreMs);
      if (l.length >= max) throw erreur(429, 'trop_de_demandes', message);
      l.push(maintenant);
      compteurs.set(cle, l);
      if (compteurs.size > 20000) for (const [k, v] of compteurs) if (!v.some((t) => t > maintenant - 3600e3)) compteurs.delete(k);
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
      ctx.entetes['Set-Cookie'] = cookieSession('', 0);
    },
  };

  function cookieSession(valeur, maxAge) {
    return `${COOKIE}=${valeur}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${conf.cookieSecurise ? '; Secure' : ''}`;
  }

  const r = creerRouteur();
  // Santé du serveur (surveillance de l'hébergeur) : aucune donnée personnelle.
  r.get('/api/sante', (ctx) => {
    let baseOk = false;
    try { baseOk = base.get('SELECT 1 ok').ok === 1; } catch { baseOk = false; }
    ctx.entetes['Cache-Control'] = 'no-store';
    if (!baseOk) ctx.statut = 503;
    return { ok: baseOk, version: VERSION, base: baseOk ? 'ok' : 'indisponible', derniereSauvegarde: conf.sauvegardes.actives ? derniereSauvegarde(conf.dossierDonnees) : null, demarreLe: DEMARRE_LE };
  });
  r.get('/api/config', (ctx) => ({
    version: VERSION,
    carte: conf.carte,
    courriel: conf.courriel.mode,
    contact: conf.contact,
    stravaClub: conf.stravaClub || null,
    boutique: { domaine: conf.boutique.domaine || null, produits: !!(conf.boutique.domaine && conf.boutique.jeton) },
    offres: conf.offres,
    paiement: {
      actif: !!(conf.paiement.secretShopify && conf.paiement.skus.formule1 && conf.paiement.skus.formule2),
      liens: conf.paiement.liens,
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
  routesEssais(r, h);
  routesPush(r, h);
  routesTroncons(r, h);
  routesTableau(r, h);
  routesMateriel(r, h);
  routesSeancesPerso(r, h);
  routesNotesCoach(r, h);
  routesPointForme(r, h);
  routesModelesCoach(r, h);
  // Sauvegarde de la base : au démarrage (si aucune du jour) puis toutes les 24 heures.
  if (conf.sauvegardes.actives) {
    const faire = () => { try { sauvegarder(base, conf.dossierDonnees, { garder: conf.sauvegardes.garder }); } catch (e) { journal.error('[sauvegarde]', e.message); } };
    if (derniereSauvegarde(conf.dossierDonnees)?.jour !== new Date().toISOString().slice(0, 10)) setTimeout(faire, 5000).unref();
    setInterval(faire, 24 * 3600e3).unref();
  }
  // Rappels de séance : vérification toutes les 5 minutes (heure locale de chaque membre).
  if (conf.push.cles) setInterval(() => h.envoyerRappels().catch((e) => journal.error('[rappels]', e.message)), 5 * 60e3).unref();
  routesActivites(r, h);
  routesCommunaute(r, h);
  routesEntrainement(r, h);
  routesBoutique(r, h);
  routesSocial(r, h);

  function lireSession(req) {
    const auth = req.headers.authorization || '';
    const jeton = auth.startsWith('Bearer ') ? auth.slice(7) : lireCookies(req)[COOKIE];
    if (!jeton) return null;
    const e = empreinte(jeton);
    const s = base.get('SELECT s.empreinte, s.vu_le, u.* FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id WHERE s.empreinte = ?', e);
    if (!s || Date.now() - s.vu_le > SESSION_MS) return null;
    if (Date.now() - s.vu_le > 3600e3) base.run('UPDATE sessions SET vu_le = ? WHERE empreinte = ?', Date.now(), e);
    return {
      session: e,
      utilisateur: {
        id: s.id, nom: s.nom, courriel: s.courriel, courrielVerifie: !!s.courriel_verifie, profil: JSON.parse(s.profil),
        couverture: s.couverture || null,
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

    const ctx = { req, res, url, entetes: { ...entetesCors, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }, params: {}, nouveauJeton: undefined };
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
      envoyerJson(res, ctx.statut || 200, resultat ?? { ok: true }, ctx.entetes, req.headers['accept-encoding']);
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
  return { serveur, conf, base, h, fermer: () => new Promise((ok) => { serveur.close(() => { base.fermer(); ok(); }); }) };
}
