// Connexions à des services tiers par OAuth 2 : Strava (import des sorties) et agenda Google
// (créneaux occupés seulement). Identifiants d'application et clé de chiffrement par variables
// d'environnement ; jetons chiffrés en base ; aucun mot de passe demandé à l'athlète.
//
// Strava : les sorties importées restent privées, dans l'historique et les statistiques de l'athlète.
// Elles ne servent ni à l'assistant IA ni au calcul du plan, ni à aucune publication (règles de l'API
// Strava retenues par BENEX ATHLETIC). Déconnexion = révocation + suppression des sorties importées.
// Google : portée « freebusy » uniquement ; BENEX ATHLETIC ne lit ni titres, ni participants, ni lieux.

import { createHash, randomBytes } from 'node:crypto';
import { erreur, lireJson } from './http.mjs';
import { empreinte } from './securite.mjs';
import { chiffrer, dechiffrer } from './chiffrement.mjs';
import { dateDansFuseau } from '../shared/replanification.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { versUtc } from '../shared/agenda.mjs';

// Types de séance de l'extension santé (@capgo/capacitor-health 8.13.0) retenus par BENEX ATHLETIC.
const SPORTS_SANTE = { running: 'course', runningTreadmill: 'course', trackAndField: 'course', hiking: 'randonnee', walking: 'marche', cycling: 'velo', bikingStationary: 'velo',
  strengthTraining: 'musculation', traditionalStrengthTraining: 'musculation', functionalStrengthTraining: 'musculation', weightlifting: 'musculation' };
const SPORTS_STRAVA = { Run: 'course', VirtualRun: 'course', TrailRun: 'trail', Walk: 'marche', Hike: 'randonnee', Ride: 'velo', VirtualRide: 'velo', GravelRide: 'velo', MountainBikeRide: 'velo', EBikeRide: 'velo', WeightTraining: 'musculation' };

export function fournisseurs(env) {
  const strava = (env.RUNAX_STRAVA_BASE || 'https://www.strava.com').replace(/\/$/, '');
  const g = (cle, defaut) => (env.RUNAX_GOOGLE_BASE ? `${env.RUNAX_GOOGLE_BASE.replace(/\/$/, '')}${cle}` : defaut);
  return {
    strava: {
      nom: 'Strava', clientId: env.STRAVA_CLIENT_ID || '', secret: env.STRAVA_CLIENT_SECRET || '',
      auth: `${strava}/oauth/authorize`, jeton: `${strava}/oauth/token`, revoquer: `${strava}/oauth/deauthorize`, api: `${strava}/api/v3`,
      portee: 'read,activity:read_all', separateur: ',',
      pkce: false, // non documenté chez Strava : pas de paramètre inconnu envoyé tant que ce n'est pas vérifié
    },
    google: {
      nom: 'Agenda Google', clientId: env.GOOGLE_CLIENT_ID || '', secret: env.GOOGLE_CLIENT_SECRET || '',
      auth: g('/auth', 'https://accounts.google.com/o/oauth2/v2/auth'), jeton: g('/token', 'https://oauth2.googleapis.com/token'),
      revoquer: g('/revoke', 'https://oauth2.googleapis.com/revoke'), api: g('/calendar/v3', 'https://www.googleapis.com/calendar/v3'),
      portee: 'https://www.googleapis.com/auth/calendar.freebusy', separateur: ' ',
      pkce: true, // PKCE (S256) pris en charge par Google pour les applications web
    },
  };
}

async function poster(url, champs) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(champs), signal: AbortSignal.timeout(15000) });
  const corps = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Refus du service (${r.status}).`), { statut: r.status });
  return corps;
}

export function routesConnexions(r, h) {
  const { base, conf } = h;
  const F = conf.connexions.fournisseurs;
  const cle = conf.connexions.cle;
  const configure = (id) => !!(cle && F[id]?.clientId && F[id]?.secret);
  const fournisseur = (id) => {
    if (!F[id]) throw erreur(404, 'introuvable', 'Service inconnu.');
    if (!configure(id)) throw erreur(503, 'non_configure', `${F[id].nom} n’est pas encore relié à BENEX ATHLETIC (identifiants d’application à configurer).`);
    return F[id];
  };
  const urlRetour = (id) => `${conf.origine}/api/connexions/${id}/retour`;
  const lire = (uid, id) => {
    const l = base.get('SELECT * FROM connexions WHERE utilisateur_id = ? AND fournisseur = ?', uid, id);
    return l ? { ...l, jetons: dechiffrer(conf.connexions.cles, l.jetons) } : null;
  };

  /** Jeton d'accès valide (rafraîchi si besoin). */
  async function acces(uid, id) {
    const c = lire(uid, id);
    if (!c) throw erreur(404, 'non_connecte', `${F[id].nom} n’est pas connecté.`);
    if (c.jetons.expireLe && c.jetons.expireLe - 60e3 > h.maintenant()) return c.jetons.access;
    let n;
    try { n = await poster(F[id].jeton, { client_id: F[id].clientId, client_secret: F[id].secret, grant_type: 'refresh_token', refresh_token: c.jetons.refresh }); } catch (e) {
      if (e.statut === 400 || e.statut === 401) {
        base.run("UPDATE connexions SET etat = 'a_reconnecter' WHERE utilisateur_id = ? AND fournisseur = ?", uid, id);
        throw erreur(409, 'a_reconnecter', `${F[id].nom} a retiré l’accès : reconnecte-toi.`);
      }
      throw erreur(502, 'service_indisponible', `${F[id].nom} ne répond pas. Réessaie plus tard.`);
    }
    const jetons = { access: n.access_token, refresh: n.refresh_token || c.jetons.refresh, expireLe: n.expires_at ? n.expires_at * 1000 : h.maintenant() + (n.expires_in || 3600) * 1000 };
    base.run('UPDATE connexions SET jetons = ? WHERE utilisateur_id = ? AND fournisseur = ?', chiffrer(cle, jetons), uid, id);
    return jetons.access;
  }

  r.get('/api/connexions', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return Object.entries(F).map(([id, f]) => {
      const l = base.get('SELECT etat, compte, cree_le, synchro_le FROM connexions WHERE utilisateur_id = ? AND fournisseur = ?', u.id, id);
      return { id, nom: f.nom, configure: configure(id), connecte: !!l, etat: l?.etat || null, compte: l?.compte || null, depuis: l?.cree_le || null, synchroLe: l?.synchro_le || null,
        importees: id === 'strava' ? base.get("SELECT COUNT(*) n FROM activites WHERE utilisateur_id = ? AND source = 'strava'", u.id).n : undefined };
    });
  });

  r.post('/api/connexions/:id/debut', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const f = fournisseur(ctx.params.id);
    const etatOauth = randomBytes(24).toString('base64url');
    base.run('DELETE FROM oauth_etats WHERE expire_le < ?', h.maintenant());
    // PKCE (RFC 7636, S256) : le vérificateur reste côté serveur (chiffré, 10 min) ; seul son empreinte part chez le service.
    const verificateur = f.pkce ? randomBytes(48).toString('base64url') : null;
    base.run('INSERT INTO oauth_etats (empreinte, utilisateur_id, fournisseur, expire_le, verificateur) VALUES (?, ?, ?, ?, ?)', empreinte(etatOauth), u.id, ctx.params.id, h.maintenant() + 10 * 60e3, verificateur ? chiffrer(cle, { v: verificateur }) : null);
    const p = { client_id: f.clientId, redirect_uri: urlRetour(ctx.params.id), response_type: 'code', scope: f.portee, state: etatOauth };
    if (verificateur) Object.assign(p, { code_challenge: createHash('sha256').update(verificateur).digest('base64url'), code_challenge_method: 'S256' });
    if (ctx.params.id === 'strava') p.approval_prompt = 'auto';
    if (ctx.params.id === 'google') Object.assign(p, { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'false' });
    return { url: `${f.auth}?${new URLSearchParams(p)}` };
  });

  // Retour du service : navigation de premier niveau, avec le cookie de session (SameSite=Lax).
  r.get('/api/connexions/:id/retour', async (ctx) => {
    const id = ctx.params.id;
    const aller = (resultat) => { ctx.fini = true; ctx.res.writeHead(302, { ...ctx.entetes, Location: `/#/appareils?connexion=${id}-${resultat}`, 'Cache-Control': 'no-store' }); ctx.res.end(); };
    const q = ctx.url.searchParams;
    const e = base.get('SELECT * FROM oauth_etats WHERE empreinte = ?', empreinte(q.get('state') || ''));
    if (e) base.run('DELETE FROM oauth_etats WHERE empreinte = ?', e.empreinte);
    if (!e || e.fournisseur !== id || e.expire_le < h.maintenant() || !ctx.utilisateur || ctx.utilisateur.id !== e.utilisateur_id || !configure(id)) return aller('invalide');
    if (q.get('error') || !q.get('code')) return aller('refus');
    // L'athlète peut décocher des autorisations : on vérifie celles réellement accordées.
    const accordees = String(q.get('scope') || F[id].portee).split(/[ ,]+/);
    if (id === 'strava' && !accordees.some((s) => s.startsWith('activity:read'))) return aller('portee');
    let t;
    try { t = await poster(F[id].jeton, { client_id: F[id].clientId, client_secret: F[id].secret, code: q.get('code'), grant_type: 'authorization_code', redirect_uri: urlRetour(id), ...(e.verificateur ? { code_verifier: dechiffrer(conf.connexions.cles, e.verificateur).v } : {}) }); } catch { return aller('erreur'); }
    if (id === 'google' && t.scope && !String(t.scope).includes('calendar.freebusy')) return aller('portee');
    const jetons = { access: t.access_token, refresh: t.refresh_token, expireLe: t.expires_at ? t.expires_at * 1000 : h.maintenant() + (t.expires_in || 3600) * 1000 };
    const compte = id === 'strava' && t.athlete ? [t.athlete.firstname, t.athlete.lastname?.[0] ? `${t.athlete.lastname[0]}.` : ''].filter(Boolean).join(' ').slice(0, 60) : null;
    base.run(`INSERT INTO connexions (utilisateur_id, fournisseur, jetons, compte, etat, cree_le) VALUES (?, ?, ?, ?, 'actif', ?)
      ON CONFLICT (utilisateur_id, fournisseur) DO UPDATE SET jetons = excluded.jetons, compte = excluded.compte, etat = 'actif'`, e.utilisateur_id, id, chiffrer(cle, jetons), compte, h.maintenant());
    return aller('ok');
  });

  r.delete('/api/connexions/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const id = ctx.params.id;
    if (!F[id]) throw erreur(404, 'introuvable', 'Service inconnu.');
    const c = cle ? lire(u.id, id) : null;
    // Révocation chez le service (au mieux), puis effacement local des jetons.
    if (c) {
      try {
        if (id === 'strava') await poster(F[id].revoquer, { access_token: c.jetons.access });
        else await poster(F[id].revoquer, { token: c.jetons.refresh || c.jetons.access });
      } catch { /* jeton déjà révoqué ou service muet : l'accès est quand même oublié ici */ }
    }
    base.run('DELETE FROM connexions WHERE utilisateur_id = ? AND fournisseur = ?', u.id, id);
    let supprimees = 0;
    if (id === 'strava') supprimees = base.run("DELETE FROM activites WHERE utilisateur_id = ? AND source = 'strava'", u.id).changes;
    return { ok: true, supprimees };
  });

  /** Sortie importée sans tracé (résumé seulement), privée ; doublon possible → « à vérifier ». */
  function insererResume(u, x) {
    if (base.get('SELECT 1 FROM activites WHERE id = ?', x.id)) return 'deja';
    const dureeMs = Math.round(x.dureeS * 1000), ecouleMs = Math.round(Math.max(x.ecouleS || 0, x.dureeS) * 1000);
    const distanceM = x.sport === 'musculation' || !(x.distanceM > 0) ? null : Math.round(x.distanceM);
    const resume = { sport: x.sport, gps: false, debut: x.debut, fin: x.debut + ecouleMs, distanceM, dureeMs, ecouleMs, pausesMs: ecouleMs - dureeMs,
      allureSecKm: distanceM ? Math.round(dureeMs / distanceM) : null, tours: [], kilometres: [], lacunes: { nb: 0, dureeMs: 0, ecartM: 0 }, interruptions: { nb: 0, dureeMs: 0 },
      rejets: {}, nbPoints: 0, efforts: {}, complet: true, raisons: [], deniveleM: x.deniveleM ?? null, importeDe: x.importeDe };
    const trace = JSON.stringify({ sport: x.sport, debut: x.debut, fin: x.debut + ecouleMs, gps: false, source: x.source, idExterne: x.idExterne, segments: [], lacunes: [], pauses: [], interruptions: [], tours: [] });
    const proche = h.trouverDoublon?.(u.id, x.sport, x.debut, resume) || null;
    const jour = dateDansFuseau(x.debut, u.profil?.fuseau || 'America/Toronto');
    base.run(`INSERT INTO activites (id, utilisateur_id, sport, titre, debut, jour, visibilite, masquage, legende, seance_id, source, resume, trace, empreinte, cree_le, carte_visible, doublon_de)
      VALUES (?, ?, ?, ?, ?, ?, 'prive', 200, NULL, NULL, ?, ?, ?, ?, ?, 0, ?)`,
    x.id, u.id, x.sport, x.titre.slice(0, 80), x.debut, jour, x.source, JSON.stringify(resume), trace, empreinte(`${x.source}:${x.idExterne}`), h.maintenant(), proche?.id || null);
    return proche ? 'a_verifier' : 'importee';
  }

  // --- Apple Santé / Health Connect (application native) : séances lues sur le téléphone ---------
  // Le téléphone lit les séances autorisées (extension Capacitor) et les envoie ici, résumé seulement.
  // Elles comptent pour le plan (ce sont les séances de l'athlète) mais ne sont pas transmises à
  // l'assistant IA (données de santé : usage limité au suivi de l'entraînement dans BENEX ATHLETIC).
  r.post('/api/activites/import-sante', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req, 256 * 1024);
    const plateforme = b.plateforme === 'ios' ? 'Apple Santé' : b.plateforme === 'android' ? 'Health Connect' : null;
    if (!plateforme) throw erreur(400, 'champs_invalides', 'Plateforme inconnue.');
    const seances = Array.isArray(b.seances) ? b.seances.slice(0, 200) : [];
    const bilan = { importees: 0, deja: 0, ignorees: 0, aVerifier: 0 };
    for (const w of seances) {
      const sport = SPORTS_SANTE[w.workoutType];
      const debut = Date.parse(w.startDate), fin = Date.parse(w.endDate);
      const idExterne = String(w.platformId || '').slice(0, 100);
      if (!sport || !idExterne || !Number.isFinite(debut) || !(Number(w.duration) > 0) || Number(w.duration) > 86400) { bilan.ignorees++; continue; }
      const res = insererResume(u, { id: `sante-${empreinte(`${b.plateforme}:${idExterne}`).slice(0, 24)}`, source: 'sante', importeDe: plateforme, idExterne, sport,
        titre: `${{ course: 'Course', trail: 'Trail', marche: 'Marche', randonnee: 'Randonnée', velo: 'Vélo', musculation: 'Musculation' }[sport]} (${plateforme})`,
        debut, dureeS: Number(w.duration), ecouleS: Number.isFinite(fin) ? (fin - debut) / 1000 : Number(w.duration), distanceM: Number(w.totalDistance) || null });
      bilan[res === 'deja' ? 'deja' : 'importees']++;
      if (res === 'a_verifier') bilan.aVerifier++;
    }
    return bilan;
  });

  // --- Strava : import des sorties --------------------------------------------------------------
  r.post('/api/connexions/strava/importer', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const f = fournisseur('strava');
    const jeton = await acces(u.id, 'strava');
    const derniere = base.get("SELECT MAX(debut) d FROM activites WHERE utilisateur_id = ? AND source = 'strava'", u.id).d;
    const apres = Math.floor((derniere ? derniere - 86400e3 : h.maintenant() - 90 * 86400e3) / 1000);
    const bilan = { importees: 0, deja: 0, ignorees: 0, aVerifier: 0 };
    for (let page = 1; page <= 4; page++) {
      const rep = await fetch(`${f.api}/athlete/activities?${new URLSearchParams({ after: String(apres), per_page: '50', page: String(page) })}`, { headers: { Authorization: `Bearer ${jeton}` }, signal: AbortSignal.timeout(15000) });
      if (rep.status === 401) { base.run("UPDATE connexions SET etat = 'a_reconnecter' WHERE utilisateur_id = ? AND fournisseur = 'strava'", u.id); throw erreur(409, 'a_reconnecter', 'Strava a retiré l’accès : reconnecte-toi.'); }
      if (rep.status === 429) throw erreur(429, 'limite', 'Strava limite les imports : réessaie dans quelques minutes.');
      if (!rep.ok) throw erreur(502, 'service_indisponible', 'Strava ne répond pas. Réessaie plus tard.');
      const liste = await rep.json();
      for (const a of liste) {
        const sport = SPORTS_STRAVA[a.sport_type] || SPORTS_STRAVA[a.type];
        const debut = Date.parse(a.start_date);
        if (!sport || !Number.isFinite(debut) || !(a.moving_time > 0)) { bilan.ignorees++; continue; }
        const res = insererResume(u, { id: `strava-${String(a.id).replace(/[^0-9]/g, '')}`, source: 'strava', importeDe: 'Strava', idExterne: String(a.id), sport, titre: String(a.name || 'Sortie Strava'),
          debut, dureeS: a.moving_time, ecouleS: a.elapsed_time || a.moving_time, distanceM: a.distance, deniveleM: a.total_elevation_gain ?? null });
        if (res === 'deja') { bilan.deja++; continue; }
        if (res === 'a_verifier') bilan.aVerifier++;
        bilan.importees++;
      }
      if (liste.length < 50) break;
    }
    base.run("UPDATE connexions SET synchro_le = ?, etat = 'actif' WHERE utilisateur_id = ? AND fournisseur = 'strava'", h.maintenant(), u.id);
    return bilan;
  });

  // --- Agenda Google : créneaux occupés, confrontés aux séances à venir -------------------------
  r.get('/api/connexions/google/occupe', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const f = fournisseur('google');
    const jeton = await acces(u.id, 'google');
    const jours = Math.min(28, Math.max(1, Number(ctx.url.searchParams.get('jours')) || 14));
    const debut = h.maintenant(), fin = debut + jours * 86400e3;
    const rep = await fetch(`${f.api}/freeBusy`, { method: 'POST', headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeMin: new Date(debut).toISOString(), timeMax: new Date(fin).toISOString(), items: [{ id: 'primary' }] }), signal: AbortSignal.timeout(15000) });
    if (rep.status === 401) { base.run("UPDATE connexions SET etat = 'a_reconnecter' WHERE utilisateur_id = ? AND fournisseur = 'google'", u.id); throw erreur(409, 'a_reconnecter', 'Google a retiré l’accès : reconnecte-toi.'); }
    if (!rep.ok) throw erreur(502, 'service_indisponible', 'Google Agenda ne répond pas. Réessaie plus tard.');
    const corps = await rep.json();
    // Seuls début et fin sont gardés ; rien n'est enregistré.
    const occupe = (corps.calendars?.primary?.busy || []).map((b) => ({ debut: Date.parse(b.start), fin: Date.parse(b.end) })).filter((b) => b.fin > b.debut);
    base.run("UPDATE connexions SET synchro_le = ? WHERE utilisateur_id = ? AND fournisseur = 'google'", h.maintenant(), u.id);
    const fuseau = u.profil?.fuseau || 'America/Toronto';
    const l = base.get('SELECT contenu FROM plans WHERE utilisateur_id = ? AND actif = 1', u.id);
    const plan = l ? JSON.parse(l.contenu) : null;
    const auj = dateDansFuseau(debut, fuseau), dernier = dateDansFuseau(fin, fuseau);
    // Une journée est « chargée » si l'agenda y laisse moins de temps libre (6 h–22 h) que la séance prévue.
    const conflits = [];
    if (plan) {
      for (const s of toutesSeances(plan).filter((x) => x.date >= auj && x.date <= dernier && !x.retiree && x.type !== 'competition')) {
        const libre = tempsLibre(s.date, occupe, fuseau);
        const besoin = (s.dureeMin || 30) * 60e3;
        if (libre.plusLong < besoin) conflits.push({ seanceId: s.id, date: s.date, libelle: s.libelle || s.type, dureeMin: s.dureeMin, plusLongLibreMin: Math.floor(libre.plusLong / 60e3) });
      }
    }
    return { occupe, conflits, fuseau, depuis: debut, jusqua: fin };
  });
}

/** Plus long créneau libre entre 6 h et 22 h (heure locale) un jour donné. */
export function tempsLibre(dateIso, occupe, fuseau) {
  const debutJour = versUtc(dateIso, '06:00', fuseau), finJour = versUtc(dateIso, '22:00', fuseau);
  const pris = occupe.filter((b) => b.fin > debutJour && b.debut < finJour).map((b) => [Math.max(b.debut, debutJour), Math.min(b.fin, finJour)]).sort((a, b) => a[0] - b[0]);
  let curseur = debutJour, plusLong = 0;
  for (const [d, f] of pris) { plusLong = Math.max(plusLong, d - curseur); curseur = Math.max(curseur, f); }
  plusLong = Math.max(plusLong, finJour - curseur);
  return { plusLong };
}
