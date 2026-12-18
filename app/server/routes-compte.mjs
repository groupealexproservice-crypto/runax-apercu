// Compte : inscription, connexion, récupération, profil, sessions, export et suppression.

import { consommerCode } from './second-facteur.mjs';
import { etatConsentements } from './routes-consentements.mjs';
import { unlinkSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { erreur, lireJson, lireCorps } from './http.mjs';
import { hacherMotDePasse, verifierMotDePasse, empreinte, nettoyerJpeg, creerLimiteur } from './securite.mjs';
import { SPORTS } from '../shared/sports.mjs';
import { OBJECTIFS, NIVEAUX } from '../shared/plan.mjs';
import { rayonValide } from '../shared/confidentialite.mjs';
import { fuseauValide } from '../shared/replanification.mjs';

const COURRIEL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export const VISIBILITES = ['prive', 'abonnes', 'club', 'membres'];
const MAX_ECHECS = 5;
const FENETRE_ECHECS = 15 * 60e3;

function libelleAppareil(ua = '') {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone ou iPad' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Appareil';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'navigateur';
  return /Capacitor|RUNAX-App/.test(ua) ? `Application BENEX ATHLETIC · ${os}` : `${nav} · ${os}`;
}

// Mots de passe trop courants refusés (liste courte, comparaison sans casse) ; refus aussi d'un mot de passe
// identique à l'adresse courriel ou fait d'un seul caractère répété.
const MOTS_DE_PASSE_COURANTS = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', '11111111', 'qwertyuiop', 'azertyuiop',
  'azerty123', 'qwerty123', 'motdepasse', 'iloveyou', 'abcd1234', 'abc12345', 'admin123', 'welcome1', 'letmein123', 'runax123', 'runaxrunax', 'coureur123', 'azertyazerty']);
export function motDePasseTropCommun(mdp, courriel = '') {
  const m = String(mdp).toLowerCase();
  const c = String(courriel || '').toLowerCase();
  return MOTS_DE_PASSE_COURANTS.has(m) || /^(.)\1+$/.test(m) || (c !== '' && (m === c || m === c.split('@')[0]));
}
function verifierMotDePasseNeuf(mdp, courriel = '') {
  if (typeof mdp !== 'string' || mdp.length < 8) throw erreur(400, 'mot_de_passe_court', 'Au moins 8 caractères.');
  if (mdp.length > 200) throw erreur(400, 'mot_de_passe_long', '200 caractères au plus.');
  if (motDePasseTropCommun(mdp, courriel)) throw erreur(400, 'mot_de_passe_courant', 'Ce mot de passe est trop courant ou trop proche de ton adresse. Choisis-en un autre.');
}

/** Ne garde que les réglages connus du profil, avec des valeurs valides. */
export function nettoyerProfil(p = {}, actuel = {}) {
  const out = { ...actuel };
  if (p.niveau !== undefined) out.niveau = NIVEAUX.some((n) => n.id === p.niveau) ? p.niveau : null;
  if (Array.isArray(p.sports)) out.sports = p.sports.filter((s) => SPORTS.some((x) => x.id === s));
  if (Array.isArray(p.objectifs)) out.objectifs = p.objectifs.filter((o) => OBJECTIFS.some((x) => x.id === o)).slice(0, 3);
  if (Array.isArray(p.jours)) out.jours = [...new Set(p.jours.map(Number))].filter((j) => Number.isInteger(j) && j >= 0 && j <= 6).sort();
  if (p.unites !== undefined) out.unites = p.unites === 'mi' ? 'mi' : 'km';
  if (p.quartier !== undefined) out.quartier = String(p.quartier || '').trim().slice(0, 60);
  if (p.visibiliteDefaut !== undefined) out.visibiliteDefaut = VISIBILITES.includes(p.visibiliteDefaut) ? p.visibiliteDefaut : 'prive';
  if (p.masquageDefaut !== undefined) out.masquageDefaut = rayonValide(p.masquageDefaut) ? Number(p.masquageDefaut) : 200;
  if (p.notifications && typeof p.notifications === 'object') {
    out.notifications = {};
    for (const k of ['reactions', 'commentaires', 'club', 'evenements']) out.notifications[k] = p.notifications[k] !== false;
  }
  if (p.voix && typeof p.voix === 'object') {
    out.voix = { active: !!p.voix.active, etapes: p.voix.etapes !== false, km: p.voix.km !== false, duree: !!p.voix.duree, vibrations: p.voix.vibrations !== false };
  }
  if (p.profilPublic !== undefined) out.profilPublic = p.profilPublic === true;
  if (p.bio !== undefined) out.bio = String(p.bio || '').trim().slice(0, 300);
  if (p.messages !== undefined) out.messages = ['personne', 'abonnements', 'membres'].includes(p.messages) ? p.messages : 'abonnements';
  if (p.consentementSante !== undefined) out.consentementSante = p.consentementSante ? { le: Date.now() } : null;
  if (p.configure !== undefined) out.configure = !!p.configure;
  // Pause automatique à l'arrêt (feu rouge) : désactivée tant que l'athlète ne l'active pas.
  if (p.autoPause !== undefined) out.autoPause = p.autoPause === true;
  // Choix distincts : présence dans Découvrir, invitations de recrutement, objectifs visibles sur le profil public.
  if (p.decouvrable !== undefined) out.decouvrable = p.decouvrable === true;
  if (p.ouvertInvitations !== undefined) out.ouvertInvitations = p.ouvertInvitations === true;
  if (p.objectifsVisibles !== undefined) out.objectifsVisibles = p.objectifsVisibles === true;
  // Partage : consentements distincts, horodatés, révocables (désactivés par défaut). Le carnet de séries d'un tiers
  // n'est visible que si son auteur y a consenti ; les accusés de lecture ne s'affichent que si les deux le veulent.
  if (p.partageSeries !== undefined) out.partageSeries = p.partageSeries === true ? (actuel.partageSeries || { le: Date.now() }) : null;
  if (p.accusesLecture !== undefined) out.accusesLecture = p.accusesLecture === true;
  if (p.fuseau !== undefined) out.fuseau = fuseauValide(p.fuseau) ? p.fuseau : 'America/Toronto';
  // Recommandations d'effort suspendues après un signalement de douleur ou de malaise :
  // seul l'athlète peut les reprendre (après avis d'un professionnel si besoin).
  if (p.effortSuspendu === false) out.effortSuspendu = null;
  return out;
}

export function routesCompte(r, h) {
  const { base, conf } = h;
  // Par courriel : 5 échecs sur 15 min. Par adresse IP : limites réglables (config.limites).
  const echecsCourriel = creerLimiteur({ fenetreMs: FENETRE_ECHECS, max: MAX_ECHECS, base, nom: 'echecs-courriel' });
  const echecsIp = creerLimiteur({ fenetreMs: FENETRE_ECHECS, max: conf.limites.echecsConnexionIp, base, nom: 'echecs-ip' });
  const inscriptionsIp = creerLimiteur({ fenetreMs: 3600e3, max: conf.limites.inscriptionsHeure, base, nom: 'inscriptions-ip' });
  const oublisIp = creerLimiteur({ fenetreMs: 3600e3, max: conf.limites.oublisHeure, base, nom: 'oublis-ip' });
  const ip = (ctx) => (conf.proxyDeConfiance && ctx.req.headers['x-forwarded-for']
    ? String(ctx.req.headers['x-forwarded-for']).split(',')[0].trim() : ctx.req.socket?.remoteAddress || 'inconnue');

  r.post('/api/inscription', async (ctx) => {
    if (inscriptionsIp.depasse(ip(ctx))) throw erreur(429, 'trop_de_demandes', 'Trop de comptes créés depuis cette connexion. Réessaie dans une heure.');
    const b = await lireJson(ctx.req);
    const nom = String(b.nom || '').trim();
    const courriel = String(b.courriel || '').trim().toLowerCase();
    const erreurs = {};
    if (nom.length < 2 || nom.length > 40) erreurs.nom = 'Entre 2 et 40 caractères.';
    if (!COURRIEL_RE.test(courriel)) erreurs.courriel = 'Adresse courriel invalide.';
    if (typeof b.motDePasse !== 'string' || b.motDePasse.length < 8) erreurs.motDePasse = 'Au moins 8 caractères.';
    if (b.conditions !== true) erreurs.conditions = 'Accepte les conditions pour créer ton compte.';
    if (Object.keys(erreurs).length) throw erreur(400, 'champs_invalides', 'Vérifie les champs indiqués.', erreurs);
    verifierMotDePasseNeuf(b.motDePasse, courriel);
    const existant = base.get('SELECT id FROM utilisateurs WHERE courriel = ?', courriel);
    if (existant && (conf.inscriptionDiscrete || conf.totp.has(courriel))) {
      // Réponse identique à une création réussie : l'existence de l'adresse ne se déduit ni du code, ni du corps, ni d'un cookie.
      inscriptionsIp.noter(ip(ctx));
      hacherMotDePasse(b.motDePasse); // même coût de calcul que pour une création (le délai ne trahit pas non plus)
      try {
        await h.envoyerCourriel({
          a: courriel, objet: 'Tentative d’inscription à BENEX ATHLETIC',
          texte: `Bonjour,\n\nQuelqu’un a tenté de créer un compte BENEX ATHLETIC avec cette adresse, qui en a déjà un. Si c’était toi, connecte-toi ou récupère ton mot de passe : ${conf.origine}/#/compte/oubli\n\nSi ce n’était pas toi, ignore ce message : rien n’a changé.`,
        });
      } catch (e) { h.journal.error('[courriel]', e.message); }
      ctx.statut = 201;
      return { ok: true, verificationRequise: true };
    }
    if (existant) {
      inscriptionsIp.noter(ip(ctx)); // une adresse déjà prise compte dans le quota : l'énumération n'est plus gratuite
      throw erreur(409, 'courriel_utilise', 'Un compte existe déjà avec ce courriel. Connecte-toi ou récupère ton compte.');
    }
    const id = h.id();
    // Confidentialité par défaut : profil privé, sorties privées, messages des seules personnes suivies.
    const profil = nettoyerProfil({ unites: 'km', visibiliteDefaut: 'abonnes', masquageDefaut: 200, notifications: {}, voix: { active: false }, configure: false, profilPublic: false, messages: 'abonnements' });
    inscriptionsIp.noter(ip(ctx));
    base.run('INSERT INTO utilisateurs (id, courriel, nom, mdp, profil, cree_le) VALUES (?, ?, ?, ?, ?, ?)',
      id, courriel, nom, hacherMotDePasse(b.motDePasse), JSON.stringify(profil), Date.now());
    await envoyerVerification(ctx, id, courriel);
    if (conf.inscriptionDiscrete || conf.totp.has(courriel)) { ctx.statut = 201; return { ok: true, verificationRequise: true }; }
    const jeton = h.ouvrirSession(ctx, id, libelleAppareil(ctx.req.headers['user-agent']));
    ctx.statut = 201;
    return { ok: true, ...(b.jeton ? { jeton } : {}) };
  });

  async function envoyerVerification(ctx, uid, courriel) {
    const jeton = ctx.nouveauJeton();
    // Un seul lien de vérification valable à la fois : les précédents sont invalidés.
    base.run("UPDATE jetons SET utilise = 1 WHERE utilisateur_id = ? AND type = 'verification' AND utilise = 0", uid);
    base.run('INSERT INTO jetons (empreinte, utilisateur_id, type, expire_le) VALUES (?, ?, ?, ?)', empreinte(jeton), uid, 'verification', Date.now() + 7 * 864e5);
    try {
      await h.envoyerCourriel({
        a: courriel, objet: 'Confirme ton courriel BENEX ATHLETIC',
        // Fragment (#/…) : le jeton n’apparaît ni dans les journaux d’accès HTTP ni dans Referer.
        texte: `Bonjour,\n\nConfirme ton adresse pour sécuriser ton compte BENEX ATHLETIC :\n${conf.origine}/#/compte/verifier/${jeton}\n\nCe lien est valable 7 jours. Si tu n’as pas créé de compte, ignore ce message.`,
      });
    } catch (e) { h.journal.error('[courriel]', e.message); }
  }

  function consommerVerification(jetonBrut) {
    const j = base.get("SELECT * FROM jetons WHERE empreinte = ? AND type = 'verification'", empreinte(String(jetonBrut || '')));
    const ok = !!(j && !j.utilise && j.expire_le > Date.now());
    if (ok) {
      base.run('UPDATE utilisateurs SET courriel_verifie = 1 WHERE id = ?', j.utilisateur_id);
      base.run("UPDATE jetons SET utilise = 1 WHERE utilisateur_id = ? AND type = 'verification'", j.utilisateur_id);
      h.appliquerPaiementsEnAttente?.(j.utilisateur_id);
    }
    return ok;
  }

  // Ancien lien ?jeton= : refus sans consommer (évite les jetons dans les journaux / Referer).
  r.get('/api/compte/verifier', (ctx) => {
    ctx.fini = true;
    ctx.res.writeHead(302, { ...ctx.entetes, 'Referrer-Policy': 'no-referrer', Location: '/#/compte/lien-invalide', 'Cache-Control': 'no-store' });
    ctx.res.end();
  });

  r.post('/api/compte/verifier', async (ctx) => {
    const b = await lireJson(ctx.req);
    if (!consommerVerification(b.jeton)) throw erreur(400, 'lien_invalide', 'Ce lien est expiré ou a déjà servi. Depuis Réglages, tu peux demander un nouveau lien.');
    return { ok: true };
  });

  r.post('/api/compte/renvoyer-verification', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (u.courrielVerifie) return { ok: true, dejaVerifie: true };
    const recents = base.get("SELECT COUNT(*) n FROM jetons WHERE utilisateur_id = ? AND type = 'verification' AND expire_le > ?", u.id, Date.now() + 7 * 864e5 - 3600e3).n;
    if (recents >= 3) throw erreur(429, 'trop_de_demandes', 'Trois envois dans l’heure : réessaie plus tard.');
    await envoyerVerification(ctx, u.id, u.courriel);
    return { ok: true };
  });

  r.post('/api/connexion', async (ctx) => {
    const b = await lireJson(ctx.req);
    const courriel = String(b.courriel || '').trim().toLowerCase();
    const adresse = ip(ctx);
    if (echecsCourriel.depasse(courriel) || echecsIp.depasse(adresse)) throw erreur(429, 'trop_d_essais', 'Trop d’essais. Réessaie dans 15 minutes ou récupère ton compte.');
    const u = base.get('SELECT * FROM utilisateurs WHERE courriel = ?', courriel);
    if (!u || !verifierMotDePasse(String(b.motDePasse || ''), u.mdp)) {
      echecsCourriel.noter(courriel); echecsIp.noter(adresse);
      throw erreur(401, 'identifiants', 'Courriel ou mot de passe incorrect.');
    }
    const facteur = conf.totp.get(courriel);
    if ((conf.production || facteur) && !u.courriel_verifie) {
      throw erreur(403, 'verification_requise', 'Confirme ton courriel avant de te connecter.');
    }
    if (facteur && !consommerCode(base, facteur, u.id, b.code)) {
      echecsCourriel.noter(courriel); echecsIp.noter(adresse);
      throw erreur(401, 'second_facteur', 'Saisis le code actuel de ton application d’authentification.');
    }
    echecsCourriel.effacer(courriel);
    const jeton = h.ouvrirSession(ctx, u.id, libelleAppareil(ctx.req.headers['user-agent']));
    if (facteur) base.run('INSERT INTO sessions_mfa (session_id) VALUES (?)', empreinte(jeton));
    return { ok: true, ...(b.jeton ? { jeton } : {}) };
  });

  r.post('/api/deconnexion', (ctx) => { h.fermerSession(ctx); return { ok: true }; });

  r.post('/api/mot-de-passe-oublie', async (ctx) => {
    if (oublisIp.depasse(ip(ctx))) throw erreur(429, 'trop_de_demandes', 'Trop de demandes depuis cette connexion. Réessaie dans une heure.');
    oublisIp.noter(ip(ctx));
    const b = await lireJson(ctx.req);
    const courriel = String(b.courriel || '').trim().toLowerCase();
    const u = base.get('SELECT id FROM utilisateurs WHERE courriel = ?', courriel);
    if (u) {
      const recents = base.get("SELECT COUNT(*) n FROM jetons WHERE utilisateur_id = ? AND type = 'reinitialisation' AND expire_le > ?", u.id, Date.now()).n;
      if (recents < 3) {
        const jeton = ctx.nouveauJeton();
        base.run('INSERT INTO jetons (empreinte, utilisateur_id, type, expire_le) VALUES (?, ?, ?, ?)', empreinte(jeton), u.id, 'reinitialisation', Date.now() + 3600e3);
        try {
          await h.envoyerCourriel({
            a: courriel, objet: 'Réinitialise ton mot de passe BENEX ATHLETIC',
            texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvre ce lien (valable 1 heure, une seule fois) :\n${conf.origine}/#/compte/reinitialiser/${jeton}\n\nSi tu n’as rien demandé, ignore ce message : ton mot de passe ne change pas.`,
          });
        } catch (e) { h.journal.error('[courriel]', e.message); }
      }
    }
    return { ok: true, message: 'Si un compte correspond à cette adresse, un lien valable 1 heure vient d’être envoyé.' };
  });

  r.post('/api/reinitialiser', async (ctx) => {
    const b = await lireJson(ctx.req);
    verifierMotDePasseNeuf(b.motDePasse);
    const j = base.get("SELECT * FROM jetons WHERE empreinte = ? AND type = 'reinitialisation'", empreinte(String(b.jeton || '')));
    if (!j || j.utilise || j.expire_le < Date.now()) throw erreur(400, 'lien_invalide', 'Ce lien est expiré ou a déjà servi. Demande un nouveau lien.');
    base.transaction(() => {
      base.run('UPDATE utilisateurs SET mdp = ?, courriel_verifie = 1 WHERE id = ?', hacherMotDePasse(b.motDePasse), j.utilisateur_id);
      h.appliquerPaiementsEnAttente?.(j.utilisateur_id);
      base.run('UPDATE jetons SET utilise = 1 WHERE empreinte = ?', j.empreinte);
      base.run('DELETE FROM sessions WHERE utilisateur_id = ?', j.utilisateur_id);
    });
    return { ok: true };
  });

  r.get('/api/moi', (ctx) => {
    if (!ctx.utilisateur && ctx.url.searchParams.has('optionnel')) return { connecte: false };
    const u = h.exigerConnexion(ctx);
    const nonLues = base.get('SELECT COUNT(*) n FROM notifications WHERE utilisateur_id = ? AND lu = 0', u.id).n;
    const messagesNonLus = base.get('SELECT COUNT(*) n FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE (c.a_id = ? OR c.b_id = ?) AND m.auteur_id <> ? AND m.lu = 0 AND m.supprime_le IS NULL', u.id, u.id, u.id).n;
    const demandes = base.get("SELECT COUNT(*) n FROM abonnements WHERE suivi_id = ? AND statut = 'en_attente'", u.id).n;
    return {
      connecte: true, id: u.id, nom: u.nom, courriel: u.courriel, courrielVerifie: u.courrielVerifie, role: u.role, test: u.test,
      photo: u.photo, profil: u.profil, club: h.statutClub(u.id), notificationsNonLues: nonLues, messagesNonLus, demandes,
      consentements: etatConsentements(base, u.id),
    };
  });

  r.put('/api/profil', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const profil = nettoyerProfil(b.profil || {}, u.profil);
    let nom = u.nom;
    if (b.nom !== undefined) {
      nom = String(b.nom).trim();
      if (nom.length < 2 || nom.length > 40) throw erreur(400, 'champs_invalides', 'Nom : entre 2 et 40 caractères.', { nom: 'Entre 2 et 40 caractères.' });
    }
    base.run('UPDATE utilisateurs SET profil = ?, nom = ? WHERE id = ?', JSON.stringify(profil), nom, u.id);
    return { ok: true, profil, nom };
  });

  r.put('/api/profil/photo', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const brut = await lireCorps(ctx.req, 4 * 1024 * 1024);
    let propre;
    try { propre = nettoyerJpeg(brut); } catch (e) { throw erreur(400, 'image_invalide', e.message); }
    const ancien = base.get('SELECT photo FROM utilisateurs WHERE id = ?', u.id).photo;
    const id = h.id();
    writeFileSync(path.join(h.dossierPhotos, `${id}.jpg`), propre);
    base.run('UPDATE utilisateurs SET photo = ? WHERE id = ?', id, u.id);
    if (ancien) try { unlinkSync(path.join(h.dossierPhotos, `${ancien}.jpg`)); } catch { /* déjà absent */ }
    return { ok: true };
  });

  r.delete('/api/profil/photo', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const ancien = base.get('SELECT photo FROM utilisateurs WHERE id = ?', u.id).photo;
    base.run('UPDATE utilisateurs SET photo = NULL WHERE id = ?', u.id);
    if (ancien) try { unlinkSync(path.join(h.dossierPhotos, `${ancien}.jpg`)); } catch { /* déjà absent */ }
    return { ok: true };
  });

  r.get('/api/membres/:id/photo', (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (ctx.params.id !== u.id && !h.compatibles(ctx, ctx.params.id)) throw erreur(404, 'introuvable', 'Pas de photo.');
    const m = base.get('SELECT photo FROM utilisateurs WHERE id = ?', ctx.params.id);
    if (!m?.photo) throw erreur(404, 'introuvable', 'Pas de photo.');
    ctx.fini = true;
    ctx.res.writeHead(200, { ...ctx.entetes, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' });
    ctx.res.end(readFileSync(path.join(h.dossierPhotos, `${m.photo}.jpg`)));
  });

  r.post('/api/mot-de-passe', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    if (!verifierMotDePasse(String(b.actuel || ''), u.mdp)) throw erreur(401, 'identifiants', 'Mot de passe actuel incorrect.');
    verifierMotDePasseNeuf(b.nouveau);
    base.run('UPDATE utilisateurs SET mdp = ? WHERE id = ?', hacherMotDePasse(b.nouveau), u.id);
    base.run('DELETE FROM sessions WHERE utilisateur_id = ? AND empreinte <> ?', u.id, ctx.session);
    return { ok: true };
  });

  r.get('/api/sessions', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT empreinte, libelle, cree_le, vu_le FROM sessions WHERE utilisateur_id = ? ORDER BY vu_le DESC', u.id)
      .map((s) => ({ id: s.empreinte.slice(0, 16), libelle: s.libelle, creeLe: s.cree_le, vuLe: s.vu_le, courante: s.empreinte === ctx.session }));
  });

  r.delete('/api/sessions/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (ctx.session.startsWith(ctx.params.id)) throw erreur(400, 'session_courante', 'Pour fermer cette session, déconnecte-toi.');
    base.run("DELETE FROM sessions WHERE utilisateur_id = ? AND substr(empreinte, 1, 16) = ?", u.id, ctx.params.id);
    return { ok: true };
  });

  r.get('/api/mes-donnees', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const brut = base.get('SELECT id, courriel, nom, courriel_verifie, profil, photo, cree_le FROM utilisateurs WHERE id = ?', u.id);
    const json = (s) => JSON.parse(s);
    ctx.entetes['Content-Disposition'] = 'attachment; filename="runax-mes-donnees.json"';
    return {
      format: 'runax-export-1', exporteLe: new Date().toISOString(),
      compte: { ...brut, profil: json(brut.profil), photo: brut.photo ? 'photo de profil (téléchargeable dans l’application)' : null },
      activites: base.all('SELECT * FROM activites WHERE utilisateur_id = ?', u.id).map((a) => ({ ...a, resume: json(a.resume), trace: json(a.trace) })),
      plans: base.all('SELECT id, actif, contenu, cree_le FROM plans WHERE utilisateur_id = ?', u.id).map((p) => ({ ...p, contenu: json(p.contenu) })),
      commentaires: base.all('SELECT id, activite_id, parent_id, texte, cree_le FROM commentaires WHERE utilisateur_id = ?', u.id),
      reactions: base.all('SELECT activite_id, cree_le FROM reactions WHERE utilisateur_id = ?', u.id),
      club: base.get('SELECT statut, demande_le, decide_le FROM club WHERE utilisateur_id = ?', u.id) || null,
      inscriptions: base.all('SELECT evenement_id, statut, cree_le FROM inscriptions WHERE utilisateur_id = ?', u.id),
      defis: base.all('SELECT defi_id, visible, cree_le FROM participations WHERE utilisateur_id = ?', u.id),
      abonnements: base.all('SELECT suivi_id, statut, cree_le FROM abonnements WHERE suiveur_id = ?', u.id),
      abonnes: base.all('SELECT suiveur_id, statut, cree_le FROM abonnements WHERE suivi_id = ?', u.id),
      blocages: base.all('SELECT bloque_id, cree_le FROM blocages WHERE bloqueur_id = ?', u.id),
      messagesEnvoyes: base.all('SELECT conversation_id, texte, cree_le FROM messages WHERE auteur_id = ?', u.id),
      groupes: base.all('SELECT groupe_id, role, statut, cree_le FROM groupe_membres WHERE utilisateur_id = ?', u.id),
      discussions: base.all('SELECT espace, texte, cree_le FROM discussions WHERE utilisateur_id = ?', u.id),
      medias: base.all('SELECT id, activite_id, cree_le FROM medias WHERE utilisateur_id = ?', u.id),
      ressentis: base.all('SELECT jour, zone, cote, intensite, note, cree_le FROM ressentis WHERE utilisateur_id = ?', u.id),
      parcours: base.all('SELECT id, nom, origine, sport, distance_m, denivele_m, segments, cree_le FROM parcours WHERE utilisateur_id = ?', u.id).map((p) => ({ ...p, segments: json(p.segments) })),
      sessions: base.all('SELECT libelle, cree_le, vu_le FROM sessions WHERE utilisateur_id = ?', u.id),
      consentements: base.all('SELECT type, accorde, version, source, le FROM consentements WHERE utilisateur_id = ? ORDER BY id', u.id),
    };
  });

  r.delete('/api/compte', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    if (!verifierMotDePasse(String(b.motDePasse || ''), u.mdp)) throw erreur(401, 'identifiants', 'Mot de passe incorrect. Rien n’a été supprimé.');
    const photos = [
      base.get('SELECT photo FROM utilisateurs WHERE id = ?', u.id).photo,
      ...base.all('SELECT id FROM medias WHERE utilisateur_id = ?', u.id).map((x) => x.id),
    ].filter(Boolean);
    base.transaction(() => {
      base.run("DELETE FROM signalements WHERE utilisateur_id = ?", u.id);
      base.run('DELETE FROM utilisateurs WHERE id = ?', u.id);
    });
    for (const p of photos) try { unlinkSync(path.join(h.dossierPhotos, `${p}.jpg`)); } catch { /* déjà absent */ }
    h.fermerSession(ctx);
    return { ok: true };
  });
}
