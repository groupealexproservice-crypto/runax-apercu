// Lot 3 : fil privé athlète ↔ coach (dossier actif), lien de profil révocable, découverte
// (consentement explicite), invitations de recrutement (Club BENEX ATHLETIC ou groupe) avec accepter,
// refuser, ignorer ou bloquer. Aucun courriel n'est jamais montré à un autre membre.

import { erreur, lireJson } from './http.mjs';
import { empreinte, nouveauJeton } from './securite.mjs';
import { lireDossier } from './routes-paiement.mjs';

const texteCourt = (t, n) => String(t || '').trim().slice(0, n);
const LIMITE_INVITATIONS_JOUR = 20;

export function routesReseau(r, h) {
  const { base, conf } = h;
  const dossierDe = (athleteId) => lireDossier(base, athleteId, h.maintenant());

  // --- Fil privé avec le coach --------------------------------------------------------------
  const messagePublic = (m) => ({
    id: m.id, texte: m.texte, role: m.role, creeLe: m.cree_le,
    auteur: m.auteur_id ? { ...h.auteur(m.auteur_id), role: m.role } : null,
    signature: m.role === 'coach' ? `${h.auteur(m.auteur_id).nom} · coach` : m.role === 'assistant' ? 'Assistant BENEX ATHLETIC · IA (synthèse)' : null,
  });
  const fil = (athleteId) => base.all('SELECT * FROM coaching_messages WHERE athlete_id = ? ORDER BY cree_le, rowid LIMIT 500', athleteId).map(messagePublic);

  async function ecrire(ctx, { athleteId, auteur, role, destinataireId }) {
    const b = await lireJson(ctx.req);
    const texte = texteCourt(b.texte, 2000);
    if (!texte) throw erreur(400, 'champs_invalides', 'Écris un message.');
    const cle = /^[A-Za-z0-9_-]{8,80}$/.test(String(b.cle || '')) ? String(b.cle) : null;
    if (cle) {
      const deja = base.get('SELECT * FROM coaching_messages WHERE athlete_id = ? AND cle = ?', athleteId, cle);
      if (deja) return { message: messagePublic(deja), rejoue: true };
    }
    const id = h.id();
    base.run('INSERT INTO coaching_messages (id, athlete_id, auteur_id, role, texte, cle, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?)', id, athleteId, auteur.id, role, texte, cle, h.maintenant());
    const lien = role === 'coach' ? '#/coaching' : `#/coach/athlete/${athleteId}`;
    h.notifier(destinataireId, 'coaching', role === 'coach' ? `${auteur.nom} (coach) t’a répondu.` : `${auteur.nom} t’a écrit.`, lien, auteur.id);
    const dest = base.get('SELECT courriel FROM utilisateurs WHERE id = ?', destinataireId);
    // Courriel de notification avec lien vers le fil ; la réponse se fait dans BENEX ATHLETIC
    // (pas de retour par courriel tant qu'un prestataire n'est pas configuré et testé).
    if (dest) await h.envoyerCourriel({ a: dest.courriel, cle: `fil-${id}`, objet: role === 'coach' ? `BENEX ATHLETIC · réponse de ${auteur.nom}` : `BENEX ATHLETIC · message de ${auteur.nom}`, texte: `${texte.slice(0, 300)}${texte.length > 300 ? '…' : ''}\n\nRéponds dans BENEX ATHLETIC : ${conf.origine}/${lien}` }).catch(() => {});
    ctx.statut = 201;
    return { message: messagePublic(base.get('SELECT * FROM coaching_messages WHERE id = ?', id)) };
  }

  r.get('/api/coaching/fil', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const d = dossierDe(u.id);
    if (!d) return { statut: 'gratuit', messages: [] };
    return { statut: d.statut, coach: d.coach_id ? h.auteur(d.coach_id) : null, messages: fil(u.id), peutEcrire: d.statut === 'actif' && !!d.coach_id };
  });
  r.post('/api/coaching/fil', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const d = dossierDe(u.id);
    if (!d || d.statut !== 'actif' || !d.coach_id) throw erreur(403, 'sans_suivi', 'Le fil avec le coach demande un suivi actif. L’historique reste consultable.');
    return ecrire(ctx, { athleteId: u.id, auteur: u, role: 'athlete', destinataireId: d.coach_id });
  });
  function exigerDossier(ctx, athleteId) {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    const d = dossierDe(athleteId);
    if (!d || d.statut !== 'actif' || d.coach_id !== coach.id) throw erreur(403, 'hors_dossier', 'Cet athlète ne fait pas partie de tes dossiers.');
    return coach;
  }
  r.get('/api/coach/athletes/:id/fil', (ctx) => {
    exigerDossier(ctx, ctx.params.id);
    return { athlete: h.auteur(ctx.params.id), messages: fil(ctx.params.id) };
  });
  r.post('/api/coach/athletes/:id/fil', async (ctx) => {
    const coach = exigerDossier(ctx, ctx.params.id);
    return ecrire(ctx, { athleteId: ctx.params.id, auteur: coach, role: 'coach', destinataireId: ctx.params.id });
  });

  // --- Lien de profil révocable ---------------------------------------------------------------
  r.get('/api/profil/lien', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const l = base.get('SELECT cree_le FROM liens_profil WHERE utilisateur_id = ?', u.id);
    return { actif: !!l, creeLe: l?.cree_le || null, profilPublic: u.profil?.profilPublic === true };
  });
  r.post('/api/profil/lien', (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (u.profil?.profilPublic !== true) throw erreur(400, 'profil_prive', 'Ton profil est privé : rends-le public pour le partager par un lien.');
    const jeton = nouveauJeton();
    base.run('INSERT INTO liens_profil (utilisateur_id, empreinte, cree_le) VALUES (?, ?, ?) ON CONFLICT(utilisateur_id) DO UPDATE SET empreinte = excluded.empreinte, cree_le = excluded.cree_le', u.id, empreinte(jeton), h.maintenant());
    return { url: `${conf.origine}/#/p/${jeton}` };
  });
  r.delete('/api/profil/lien', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM liens_profil WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });
  /** Profil vu par le lien : seulement les éléments publics choisis ; jamais de sortie, de position ni de courriel. */
  r.get('/api/p/:jeton', (ctx) => {
    const l = base.get('SELECT utilisateur_id FROM liens_profil WHERE empreinte = ?', empreinte(String(ctx.params.jeton || '')));
    if (!l) throw erreur(404, 'introuvable', 'Ce lien de profil n’existe pas ou a été retiré.');
    const u = base.get('SELECT id, nom, photo, profil FROM utilisateurs WHERE id = ?', l.utilisateur_id);
    const p = JSON.parse(u.profil);
    if (p.profilPublic !== true) throw erreur(404, 'introuvable', 'Ce profil est privé.');
    return {
      nom: u.nom, photo: !!u.photo, bio: p.bio || null, sports: p.sports || [], ville: p.quartier || null,
      objectifs: p.objectifsVisibles ? p.objectifs || [] : [], ouvertInvitations: p.ouvertInvitations === true,
    };
  });

  // --- Découvrir ------------------------------------------------------------------------------
  r.get('/api/decouvrir', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const sport = String(ctx.url.searchParams.get('sport') || '');
    const ville = String(ctx.url.searchParams.get('ville') || '').trim().toLowerCase();
    const graine = Number(new Date(h.maintenant()).toISOString().slice(0, 10).replace(/-/g, '')) % 997;
    const athletes = base.all('SELECT id, profil FROM utilisateurs WHERE id <> ?', u.id).map((x) => ({ id: x.id, p: JSON.parse(x.profil) }))
      // Présence dans Découvrir : profil public ET choix explicite « apparaître dans Découvrir ».
      .filter((x) => x.p.profilPublic === true && x.p.decouvrable === true && h.compatibles(ctx, x.id))
      .filter((x) => (!sport || (x.p.sports || []).includes(sport)) && (!ville || String(x.p.quartier || '').toLowerCase().includes(ville)))
      .sort((a, b) => ((a.id.charCodeAt(0) * graine) % 101) - ((b.id.charCodeAt(0) * graine) % 101))
      .slice(0, 30)
      .map((x) => ({ ...h.auteur(x.id), sports: x.p.sports || [], ville: x.p.quartier || null, ouvertInvitations: x.p.ouvertInvitations === true, suivi: h.suit(u.id, x.id) }));
    const groupes = base.all('SELECT g.id, g.nom, g.description, g.prive, (SELECT COUNT(*) FROM groupe_membres m WHERE m.groupe_id = g.id AND m.statut = ?) n FROM groupes g ORDER BY n DESC LIMIT 10', 'membre')
      .map((g) => ({ id: g.id, nom: g.nom, description: g.description, surDemande: !!g.prive, membres: g.n }));
    return { athletes, groupes, note: 'Aucune position en direct dans les suggestions ; seule la ville indiquée par chacun est utilisée.' };
  });

  // --- Invitations de recrutement --------------------------------------------------------------
  const invitationPublique = (i) => ({
    id: i.id, statut: i.statut, message: i.message, creeLe: i.cree_le, expediteur: h.auteur(i.expediteur_id),
    cible: i.groupe_id ? { type: 'groupe', id: i.groupe_id, nom: base.get('SELECT nom FROM groupes WHERE id = ?', i.groupe_id)?.nom || 'Groupe' } : { type: 'club', nom: 'Club BENEX ATHLETIC' },
  });
  r.post('/api/invitations', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const dest = String(b.destinataireId || '');
    const groupeId = b.groupeId ? String(b.groupeId) : null;
    // Représentant autorisé : l'équipe BENEX ATHLETIC pour le Club, un administrateur du groupe pour un groupe.
    if (groupeId) {
      const role = base.get("SELECT role FROM groupe_membres WHERE groupe_id = ? AND utilisateur_id = ? AND statut = 'membre'", groupeId, u.id)?.role;
      if (role !== 'admin') throw erreur(403, 'interdit', 'Seul un administrateur du groupe peut inviter.');
    } else if (u.role !== 'admin') throw erreur(403, 'interdit', 'Seule l’équipe BENEX ATHLETIC invite au Club.');
    const p = h.profilDe(dest);
    if (!p || dest === u.id || !h.compatibles(ctx, dest)) throw erreur(404, 'introuvable', 'Membre introuvable.');
    if (p.ouvertInvitations !== true) throw erreur(403, 'ferme_invitations', 'Ce membre n’accepte pas les invitations.');
    if (base.get("SELECT 1 FROM invitations WHERE expediteur_id = ? AND destinataire_id = ? AND COALESCE(groupe_id, '') = ? AND statut IN ('en_attente', 'refusee', 'ignoree', 'bloquee')", u.id, dest, groupeId || '')) {
      throw erreur(409, 'deja_invite', 'Invitation déjà envoyée : pas de relance.');
    }
    const n = base.get('SELECT COUNT(*) n FROM invitations WHERE expediteur_id = ? AND cree_le > ?', u.id, h.maintenant() - 86400e3).n;
    if (n >= LIMITE_INVITATIONS_JOUR) throw erreur(429, 'limite', 'Limite de 20 invitations par jour atteinte.');
    const id = h.id();
    base.run('INSERT INTO invitations (id, expediteur_id, destinataire_id, groupe_id, message, statut, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?)', id, u.id, dest, groupeId, texteCourt(b.message, 300) || null, 'en_attente', h.maintenant());
    h.notifier(dest, 'invitation', `${u.nom} t’invite à rejoindre ${groupeId ? 'un groupe' : 'le Club BENEX ATHLETIC'}.`, '#/club/invitations', u.id);
    ctx.statut = 201;
    return { ok: true, id };
  });
  r.get('/api/invitations', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all("SELECT * FROM invitations WHERE destinataire_id = ? AND statut = 'en_attente' ORDER BY cree_le DESC", u.id)
      .filter((i) => !h.bloque(u.id, i.expediteur_id)).map(invitationPublique);
  });
  r.post('/api/invitations/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const i = base.get("SELECT * FROM invitations WHERE id = ? AND destinataire_id = ? AND statut = 'en_attente'", ctx.params.id, u.id);
    if (!i) throw erreur(404, 'introuvable', 'Invitation introuvable ou déjà traitée.');
    const action = b.action;
    if (!['accepter', 'refuser', 'ignorer', 'bloquer'].includes(action)) throw erreur(400, 'champs_invalides', 'Action : accepter, refuser, ignorer ou bloquer.');
    const statut = { accepter: 'acceptee', refuser: 'refusee', ignorer: 'ignoree', bloquer: 'bloquee' }[action];
    base.transaction(() => {
      base.run('UPDATE invitations SET statut = ?, repondu_le = ? WHERE id = ?', statut, h.maintenant(), i.id);
      if (action === 'bloquer') base.run('INSERT OR IGNORE INTO blocages (bloqueur_id, bloque_id, cree_le) VALUES (?, ?, ?)', u.id, i.expediteur_id, h.maintenant());
      if (action === 'accepter') {
        if (i.groupe_id) base.run("INSERT OR REPLACE INTO groupe_membres (groupe_id, utilisateur_id, role, statut, cree_le) VALUES (?, ?, 'membre', 'membre', ?)", i.groupe_id, u.id, h.maintenant());
        // Invitée par l'équipe, la personne devient membre du Club sans nouvelle validation.
        else base.run("INSERT OR REPLACE INTO club (utilisateur_id, statut, message, demande_le, decide_le, decide_par) VALUES (?, 'membre', 'Invitation acceptée', ?, ?, ?)", u.id, h.maintenant(), h.maintenant(), i.expediteur_id);
      }
    });
    if (action === 'accepter') h.notifier(i.expediteur_id, 'invitation', `${u.nom} a accepté ton invitation.`, null, u.id);
    return { ok: true, statut };
  });
}

// --- Suivi en direct d'une sortie (privé, temporaire, révocable) ----------------------------
// Position approximative (≈ 1 km) par défaut ; position précise seulement sur choix distinct.
export function routesDirect(r, h) {
  const { base, conf } = h;
  const actifDe = (uid) => base.get('SELECT * FROM suivis_direct WHERE utilisateur_id = ? AND arrete_le IS NULL AND expire_le > ? ORDER BY cree_le DESC LIMIT 1', uid, h.maintenant());
  const proprio = (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = base.get('SELECT * FROM suivis_direct WHERE id = ? AND utilisateur_id = ?', ctx.params.id, u.id);
    if (!s) throw erreur(404, 'introuvable', 'Suivi introuvable.');
    return s;
  };
  r.get('/api/direct', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = actifDe(u.id);
    return s ? { id: s.id, expireLe: s.expire_le, precis: !!s.precis, majLe: s.maj_le } : { id: null };
  });
  r.post('/api/direct', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const heures = [1, 2, 4, 6].includes(Number(b.dureeH)) ? Number(b.dureeH) : 2;
    base.run('UPDATE suivis_direct SET arrete_le = ? WHERE utilisateur_id = ? AND arrete_le IS NULL', h.maintenant(), u.id);
    const jeton = nouveauJeton();
    const id = h.id();
    base.run('INSERT INTO suivis_direct (id, utilisateur_id, empreinte, sport, precis, cree_le, expire_le) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, u.id, empreinte(jeton), texteCourt(b.sport, 20) || 'course', b.precis === true ? 1 : 0, h.maintenant(), h.maintenant() + heures * 3600e3);
    ctx.statut = 201;
    return { id, url: `${conf.origine}/#/direct/${jeton}`, expireLe: h.maintenant() + heures * 3600e3, precis: b.precis === true };
  });
  r.put('/api/direct/:id/position', async (ctx) => {
    const s = proprio(ctx);
    if (s.arrete_le || s.expire_le <= h.maintenant()) throw erreur(410, 'termine', 'Ce suivi est terminé.');
    const b = await lireJson(ctx.req);
    const lat = Number(b.lat), lon = Number(b.lon);
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw erreur(400, 'champs_invalides', 'Position invalide.');
    const pos = { lat, lon, acc: Number(b.acc) || null, t: Number(b.t) || h.maintenant(), distanceM: Number.isFinite(Number(b.distanceM)) ? Math.round(Number(b.distanceM)) : null, dureeMs: Number(b.dureeMs) || null, etat: b.etat === 'pause' ? 'pause' : 'en_cours' };
    base.run('UPDATE suivis_direct SET position = ?, maj_le = ? WHERE id = ?', JSON.stringify(pos), h.maintenant(), s.id);
    return { ok: true };
  });
  r.patch('/api/direct/:id', async (ctx) => {
    const s = proprio(ctx);
    const b = await lireJson(ctx.req);
    if (b.precis !== undefined) base.run('UPDATE suivis_direct SET precis = ? WHERE id = ?', b.precis === true ? 1 : 0, s.id);
    return { ok: true, precis: b.precis === true };
  });
  r.delete('/api/direct/:id', (ctx) => {
    const s = proprio(ctx);
    base.run('UPDATE suivis_direct SET arrete_le = COALESCE(arrete_le, ?) WHERE id = ?', h.maintenant(), s.id);
    return { ok: true };
  });
  /** Page des proches : aucune connexion requise ; rien après l'arrêt ou l'expiration. */
  r.get('/api/direct/public/:jeton', (ctx) => {
    const s = base.get('SELECT * FROM suivis_direct WHERE empreinte = ?', empreinte(String(ctx.params.jeton || '')));
    if (!s) throw erreur(404, 'introuvable', 'Lien de suivi inconnu.');
    const u = base.get('SELECT nom FROM utilisateurs WHERE id = ?', s.utilisateur_id);
    const statut = s.arrete_le ? 'termine' : s.expire_le <= h.maintenant() ? 'expire' : 'en_cours';
    const base_ = { nom: u?.nom || 'Membre BENEX ATHLETIC', sport: s.sport, statut, depuis: s.cree_le, expireLe: s.expire_le, majLe: s.maj_le };
    if (statut !== 'en_cours' || !s.position) return { ...base_, position: null };
    const p = JSON.parse(s.position);
    const arrondi = (x) => Math.round(x * 100) / 100;
    return { ...base_, precis: !!s.precis, position: s.precis ? { lat: p.lat, lon: p.lon, acc: p.acc } : { lat: arrondi(p.lat), lon: arrondi(p.lon), approximative: true, rayonM: 1000 }, distanceM: p.distanceM, dureeMs: p.dureeMs, etat: p.etat };
  });
}
