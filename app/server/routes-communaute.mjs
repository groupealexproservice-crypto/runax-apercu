// Communauté : fil, Bravo, commentaires et réponses, notifications, signalements,
// Club BENEX ATHLETIC (adhésion validée), sorties de groupe et événements, défis.

import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { erreur, lireJson, lireCorps } from './http.mjs';
import { nettoyerJpeg, creerLimiteur } from './securite.mjs';
import { versListe } from './routes-activites.mjs';
import { isoValide } from '../shared/dates.mjs';
import { SPORTS } from '../shared/sports.mjs';

const texteCourt = (s, max) => String(s || '').trim().slice(0, max);

export function routesCommunaute(r, h) {
  const { base } = h;

  // --- Fil d'activité ----------------------------------------------------
  /**
   * Fil : curseur « keyset » (publie_le, id) sans doublon ni saut même à égalité d'horodatage ; `avant` (ancien paramètre,
   * horodatage seul) reste accepté. Le SQL écarte d'emblée les sorties privées et les auteurs bloqués (dans les deux sens) ;
   * `peutVoir` revalide chaque ligne (il fait foi). On balaie par lots jusqu'à 20 éléments visibles, avec un plafond de
   * lots, pour qu'une longue série de sorties invisibles ne vide pas la page. Compteurs calculés par lot.
   */
  const TAILLE_FIL = 20, LOT_FIL = 100, LOTS_MAX = 10;
  r.get('/api/fil', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const abonnements = ctx.url.searchParams.get('portee') === 'abonnements';
    let [t, id] = String(ctx.url.searchParams.get('curseur') || '').split(':');
    if (!ctx.url.searchParams.get('curseur')) { t = Number(ctx.url.searchParams.get('avant')) || h.maintenant() + 864e5; id = '\uffff'; }
    let borneT = Number(t) || h.maintenant() + 864e5; let borneId = id ?? '\uffff';
    const suivis = abonnements ? new Set(base.all("SELECT suivi_id FROM abonnements WHERE suiveur_id = ? AND statut = 'accepte'", u.id).map((x) => x.suivi_id)) : null;
    const visibles = []; let epuise = false;
    for (let lot = 0; lot < LOTS_MAX && visibles.length < TAILLE_FIL && !epuise; lot++) {
      const lignes = base.all(`SELECT * FROM activites a WHERE a.visibilite <> 'prive' AND a.publie_le IS NOT NULL
        AND (a.publie_le < ? OR (a.publie_le = ? AND a.id < ?))
        AND NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueur_id = a.utilisateur_id AND b.bloque_id = ?) OR (b.bloqueur_id = ? AND b.bloque_id = a.utilisateur_id))
        ORDER BY a.publie_le DESC, a.id DESC LIMIT ?`, borneT, borneT, borneId, u.id, u.id, LOT_FIL);
      if (lignes.length < LOT_FIL) epuise = true;
      for (const a of lignes) {
        borneT = a.publie_le; borneId = a.id;
        if ((!abonnements || a.utilisateur_id === u.id || suivis.has(a.utilisateur_id)) && h.peutVoir(ctx, a)) {
          visibles.push(a);
          if (visibles.length === TAILLE_FIL) break;
        }
      }
    }
    const ids = visibles.map((a) => a.id);
    const marques = ids.map(() => '?').join(',') || "''";
    const compte = (table) => new Map(base.all(`SELECT x.activite_id id, COUNT(*) n FROM ${table} x WHERE x.activite_id IN (${marques})
      AND NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueur_id = ? AND b.bloque_id = x.utilisateur_id) OR (b.bloqueur_id = x.utilisateur_id AND b.bloque_id = ?)) GROUP BY x.activite_id`, ...ids, u.id, u.id).map((x) => [x.id, x.n]));
    const bravos = compte('reactions'), commentaires = compte('commentaires');
    const miens = new Set(base.all(`SELECT activite_id FROM reactions WHERE utilisateur_id = ? AND activite_id IN (${marques})`, u.id, ...ids).map((x) => x.activite_id));
    const pleine = visibles.length === TAILLE_FIL;
    const dernier = visibles.at(-1);
    return {
      elements: visibles.map((a) => ({
        ...versListe(base, a, { proprietaire: a.utilisateur_id === u.id }),
        auteur: h.auteur(a.utilisateur_id),
        proprietaire: a.utilisateur_id === u.id,
        bravos: bravos.get(a.id) || 0, aBravo: miens.has(a.id), commentaires: commentaires.get(a.id) || 0,
      })),
      suite: pleine ? dernier.publie_le : null, // ancien curseur (horodatage seul), conservé pour la compatibilité
      curseur: pleine || !epuise ? `${borneT}:${borneId}` : null, // jusqu'où le balayage est allé
    };
  });

  function activiteVisible(ctx, id) {
    const a = base.get('SELECT * FROM activites WHERE id = ?', id);
    if (!a || !h.peutVoir(ctx, a)) throw erreur(404, 'introuvable', 'Sortie introuvable.');
    return a;
  }
  const veutNotif = (uid, type) => {
    const p = JSON.parse(base.get('SELECT profil FROM utilisateurs WHERE id = ?', uid)?.profil || '{}');
    return p.notifications?.[type] !== false;
  };

  r.get('/api/activites/:id/bravos', (ctx) => {
    h.exigerConnexion(ctx);
    const a = activiteVisible(ctx, ctx.params.id);
    return base.all('SELECT utilisateur_id FROM reactions WHERE activite_id = ? ORDER BY cree_le DESC', a.id)
      .filter((x) => !h.bloque(ctx.utilisateur.id, x.utilisateur_id)).map((x) => h.auteur(x.utilisateur_id));
  });

  r.post('/api/activites/:id/bravo', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = activiteVisible(ctx, ctx.params.id);
    if (a.utilisateur_id === u.id) throw erreur(400, 'propre_sortie', 'Tu ne peux pas réagir à ta propre sortie.');
    const res = base.run('INSERT OR IGNORE INTO reactions (activite_id, utilisateur_id, cree_le) VALUES (?, ?, ?)', a.id, u.id, h.maintenant());
    if (res.changes && veutNotif(a.utilisateur_id, 'reactions')) h.notifier(a.utilisateur_id, 'bravo', `${u.nom} a réagi à « ${a.titre} »`, `#/activite/${a.id}`, u.id);
    return { ok: true };
  });

  r.delete('/api/activites/:id/bravo', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = activiteVisible(ctx, ctx.params.id);
    base.run('DELETE FROM reactions WHERE activite_id = ? AND utilisateur_id = ?', a.id, u.id);
    return { ok: true };
  });

  // Commentaires : page keyset (cree_le, id) pour les fils longs ; racines et réponses dans le même flux.
  const TAILLE_COM = 50;
  r.get('/api/activites/:id/commentaires', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = activiteVisible(ctx, ctx.params.id);
    const limite = Math.min(Math.max(Number(ctx.url.searchParams.get('limite')) || TAILLE_COM, 1), 100);
    let [t, id] = String(ctx.url.searchParams.get('curseur') || '').split(':');
    const borneT = Number(t) || 0;
    const borneId = id || '';
    const lignes = base.all(
      `SELECT * FROM commentaires WHERE activite_id = ? AND (cree_le > ? OR (cree_le = ? AND id > ?))
       ORDER BY cree_le ASC, id ASC LIMIT ?`,
      a.id, borneT, borneT, borneId, limite + 1,
    );
    const plus = lignes.length > limite;
    const page = plus ? lignes.slice(0, limite) : lignes;
    const elements = page.filter((c) => !h.bloque(u.id, c.utilisateur_id)).map((c) => ({
      id: c.id, parentId: c.parent_id, texte: c.texte, creeLe: c.cree_le, auteur: h.auteur(c.utilisateur_id),
      peutSupprimer: c.utilisateur_id === u.id || a.utilisateur_id === u.id || u.role === 'admin',
    }));
    const dernier = page.at(-1);
    return {
      elements,
      curseur: plus && dernier ? `${dernier.cree_le}:${dernier.id}` : null,
    };
  });

  r.post('/api/activites/:id/commentaires', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = activiteVisible(ctx, ctx.params.id);
    const b = await lireJson(ctx.req);
    const texte = texteCourt(b.texte, 1000);
    if (!texte) throw erreur(400, 'texte_vide', 'Écris un commentaire.');
    let parent = null;
    if (b.parentId) {
      parent = base.get('SELECT * FROM commentaires WHERE id = ? AND activite_id = ?', String(b.parentId), a.id);
      if (!parent) throw erreur(400, 'parent_invalide', 'Commentaire d’origine introuvable.');
      if (parent.parent_id) parent = base.get('SELECT * FROM commentaires WHERE id = ?', parent.parent_id);
    }
    const id = h.id();
    base.run('INSERT INTO commentaires (id, activite_id, utilisateur_id, parent_id, texte, cree_le) VALUES (?, ?, ?, ?, ?, ?)', id, a.id, u.id, parent?.id || null, texte, h.maintenant());
    if (a.utilisateur_id !== u.id && veutNotif(a.utilisateur_id, 'commentaires')) h.notifier(a.utilisateur_id, 'commentaire', `${u.nom} a commenté « ${a.titre} »`, `#/activite/${a.id}`, u.id);
    // Une réponse n'est notifiée que si son destinataire peut encore voir la sortie.
    if (parent && parent.utilisateur_id !== u.id && parent.utilisateur_id !== a.utilisateur_id && veutNotif(parent.utilisateur_id, 'commentaires')
      && h.peutVoir({ utilisateur: { id: parent.utilisateur_id, test: h.profilDe(parent.utilisateur_id).test } }, a)) {
      h.notifier(parent.utilisateur_id, 'reponse', `${u.nom} a répondu à ton commentaire`, `#/activite/${a.id}`, u.id);
    }
    ctx.statut = 201;
    return { ok: true, id };
  });

  r.delete('/api/commentaires/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = base.get('SELECT c.*, a.utilisateur_id proprio FROM commentaires c JOIN activites a ON a.id = c.activite_id WHERE c.id = ?', ctx.params.id);
    if (!c) throw erreur(404, 'introuvable', 'Commentaire introuvable.');
    if (c.utilisateur_id !== u.id && c.proprio !== u.id && u.role !== 'admin') throw erreur(403, 'interdit', 'Tu ne peux pas supprimer ce commentaire.');
    base.run('DELETE FROM commentaires WHERE id = ?', c.id);
    return { ok: true };
  });

  // --- Notifications (S8) : pagination keyset + regroupement type+lien ----
  const TAILLE_NOTIF = 30;
  const TYPES_REGROUPEMENT = new Set(['bravo', 'commentaire', 'reponse']);

  /** Regroupe les notifications consécutives de même type et même lien (dans la page). */
  function regrouperNotifications(brutes) {
    const groupes = [];
    for (const n of brutes) {
      const dernier = groupes.at(-1);
      if (dernier && TYPES_REGROUPEMENT.has(n.type) && dernier.type === n.type && dernier.lien === n.lien) {
        dernier.compte += 1;
        dernier.ids.push(n.id);
        if (!n.lu) dernier.lu = false;
        continue;
      }
      groupes.push({
        id: n.id, type: n.type, texte: n.texte, lien: n.lien, lu: n.lu, creeLe: n.creeLe,
        compte: 1, ids: [n.id],
      });
    }
    for (const g of groupes) {
      if (g.compte <= 1) continue;
      if (g.type === 'bravo') g.texte = `${g.compte} personnes ont réagi à une de tes sorties`;
      else if (g.type === 'commentaire') g.texte = `${g.compte} nouveaux commentaires sur une de tes sorties`;
      else if (g.type === 'reponse') g.texte = `${g.compte} réponses à tes commentaires`;
    }
    return groupes;
  }

  r.get('/api/notifications', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const limite = Math.min(Math.max(Number(ctx.url.searchParams.get('limite')) || TAILLE_NOTIF, 1), 50);
    let [t, id] = String(ctx.url.searchParams.get('curseur') || '').split(':');
    const borneT = Number(t) || (h.maintenant() + 864e5);
    const borneId = id || '\uffff';
    const lignes = base.all(
      `SELECT id, type, texte, lien, lu, cree_le FROM notifications
       WHERE utilisateur_id = ? AND (cree_le < ? OR (cree_le = ? AND id < ?))
       ORDER BY cree_le DESC, id DESC LIMIT ?`,
      u.id, borneT, borneT, borneId, limite + 1,
    );
    const plus = lignes.length > limite;
    const page = plus ? lignes.slice(0, limite) : lignes;
    const brutes = page.map((n) => ({ id: n.id, type: n.type, texte: n.texte, lien: n.lien, lu: !!n.lu, creeLe: n.cree_le }));
    const dernier = page.at(-1);
    const nonLues = base.get('SELECT COUNT(*) n FROM notifications WHERE utilisateur_id = ? AND lu = 0', u.id).n;
    return {
      elements: regrouperNotifications(brutes),
      curseur: plus && dernier ? `${dernier.cree_le}:${dernier.id}` : null,
      nonLues,
    };
  });
  r.post('/api/notifications/lues', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const ids = Array.isArray(b.ids) ? b.ids.map((x) => String(x)).filter(Boolean).slice(0, 200) : null;
    if (ids?.length) {
      const marques = ids.map(() => '?').join(',');
      base.run(`UPDATE notifications SET lu = 1 WHERE utilisateur_id = ? AND id IN (${marques})`, u.id, ...ids);
    } else {
      base.run('UPDATE notifications SET lu = 1 WHERE utilisateur_id = ?', u.id);
    }
    return { ok: true, nonLues: base.get('SELECT COUNT(*) n FROM notifications WHERE utilisateur_id = ? AND lu = 0', u.id).n };
  });

  // --- Signalements et modération ----------------------------------------
  const signalementsMembre = creerLimiteur({ fenetreMs: 3600e3, max: 20, base, nom: 'signalements-membre' });
  /** Contenu visé, s'il est visible par `ctx` : { texte, auteur } (texte conservé en instantané). */
  function cibleSignalable(ctx, type, id) {
    const moi = ctx.utilisateur.id;
    if (type === 'message') {
      const m = base.get('SELECT m.texte, m.auteur_id, m.supprime_le FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE m.id = ? AND (c.a_id = ? OR c.b_id = ?)', id, moi, moi);
      return m && !m.supprime_le ? { texte: m.texte, auteur: m.auteur_id } : null;
    }
    if (type === 'activite') {
      const a = base.get('SELECT * FROM activites WHERE id = ?', id);
      return a && h.peutVoir(ctx, a) ? { texte: `${a.titre}${a.legende ? ' — ' + a.legende : ''}`, auteur: a.utilisateur_id } : null;
    }
    if (type === 'commentaire') {
      const c = base.get('SELECT c.texte, c.utilisateur_id, c.activite_id FROM commentaires c WHERE c.id = ?', id);
      const a = c && base.get('SELECT * FROM activites WHERE id = ?', c.activite_id);
      return c && a && h.peutVoir(ctx, a) && !h.bloque(moi, c.utilisateur_id) ? { texte: c.texte, auteur: c.utilisateur_id } : null;
    }
    if (type === 'membre') {
      const m = base.get('SELECT id, nom FROM utilisateurs WHERE id = ?', id);
      return m && (m.id === moi || h.compatibles(ctx, m.id)) ? { texte: m.nom, auteur: m.id } : null;
    }
    if (type === 'discussion') {
      const d = base.get('SELECT texte, utilisateur_id, espace FROM discussions WHERE id = ?', id);
      if (!d) return null;
      const g = /^groupe-(.+)$/.exec(d.espace);
      const membre = d.espace === 'club' ? h.statutClub(moi) === 'membre' || ctx.utilisateur.role === 'admin'
        : !!g && !!base.get("SELECT 1 FROM groupe_membres WHERE groupe_id = ? AND utilisateur_id = ? AND statut = 'membre'", g[1], moi);
      return membre ? { texte: d.texte, auteur: d.utilisateur_id } : null;
    }
    return null;
  }
  r.post('/api/signalements', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    if (!['activite', 'commentaire', 'membre', 'message', 'discussion'].includes(b.type)) throw erreur(400, 'type_invalide', 'Type de contenu invalide.');
    const motif = texteCourt(b.motif, 300);
    if (!motif) throw erreur(400, 'motif_requis', 'Indique la raison du signalement.');
    const cibleId = String(b.id ?? '').slice(0, 80);
    // Seul ce que le membre peut lui-même voir se signale : sinon on ne sonde pas l'existence de contenus privés.
    const cible = cibleSignalable(ctx, b.type, cibleId);
    if (!cible) throw erreur(404, 'introuvable', 'Contenu introuvable.');
    if (cible.auteur === u.id) throw erreur(400, 'propre_contenu', 'Tu ne peux pas signaler ton propre contenu.');
    if (signalementsMembre.depasse(u.id)) throw erreur(429, 'trop_de_signalements', 'Beaucoup de signalements : réessaie plus tard.');
    // Un même contenu signalé deux fois par le même membre : une seule ligne.
    if (!base.get('SELECT 1 FROM signalements WHERE cible_type = ? AND cible_id = ? AND utilisateur_id = ? AND traite = 0', b.type, cibleId, u.id)) {
      signalementsMembre.noter(u.id);
      base.run('INSERT INTO signalements (id, cible_type, cible_id, utilisateur_id, motif, instantane, cible_auteur_id, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', h.id(), b.type, cibleId, u.id, motif, String(cible.texte || '').slice(0, 2000), cible.auteur || null, h.maintenant());
    }
    return { ok: true };
  });
  r.get('/api/admin/signalements', (ctx) => {
    h.exigerRole(ctx, 'admin');
    const REQ = {
      activite: 'SELECT titre texte, utilisateur_id FROM activites WHERE id = ?',
      commentaire: 'SELECT texte, utilisateur_id FROM commentaires WHERE id = ?',
      membre: "SELECT nom texte, id utilisateur_id FROM utilisateurs WHERE id = ?",
      message: 'SELECT texte, auteur_id utilisateur_id, supprime_le FROM messages WHERE id = ?',
      discussion: 'SELECT texte, utilisateur_id FROM discussions WHERE id = ?',
    };
    return base.all('SELECT * FROM signalements WHERE traite = 0 ORDER BY cree_le').map((s) => {
      const cible = base.get(REQ[s.cible_type], s.cible_id);
      return { id: s.id, type: s.cible_type, cibleId: s.cible_id, motif: s.motif, creeLe: s.cree_le, contenu: cible?.texte || s.instantane || '(supprimé)', instantane: s.instantane || null, supprime: !cible || !!cible.supprime_le, auteur: cible ? h.auteur(cible.utilisateur_id) : (s.cible_auteur_id ? h.auteur(s.cible_auteur_id) : null) };
    });
  });
  r.post('/api/admin/signalements/:id', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const b = await lireJson(ctx.req);
    const s = base.get('SELECT * FROM signalements WHERE id = ?', ctx.params.id);
    if (!s) throw erreur(404, 'introuvable', 'Signalement introuvable.');
    if (b.action === 'retirer') {
      if (s.cible_type === 'commentaire') base.run('DELETE FROM commentaires WHERE id = ?', s.cible_id);
      if (s.cible_type === 'activite') base.run("UPDATE activites SET visibilite = 'prive', publie_le = NULL WHERE id = ?", s.cible_id);
      if (s.cible_type === 'message') base.run('DELETE FROM messages WHERE id = ?', s.cible_id);
      if (s.cible_type === 'discussion') base.run('DELETE FROM discussions WHERE id = ?', s.cible_id);
    }
    base.run('UPDATE signalements SET traite = 1 WHERE cible_type = ? AND cible_id = ?', s.cible_type, s.cible_id);
    return { ok: true };
  });

  // --- Club BENEX ATHLETIC --------------------------------------------------------
  r.get('/api/club', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const ligne = base.get('SELECT statut, demande_le, decide_le FROM club WHERE utilisateur_id = ?', u.id);
    const out = {
      statut: ligne?.statut || null, demandeLe: ligne?.demande_le || null,
      membres: base.get("SELECT COUNT(*) n FROM club WHERE statut = 'membre'").n,
      stravaClub: h.conf.stravaClub || null,
    };
    if (u.role === 'admin') {
      out.demandes = base.all("SELECT * FROM club WHERE statut = 'en_attente' ORDER BY demande_le")
        .map((d) => ({ utilisateur: h.auteur(d.utilisateur_id), message: d.message, demandeLe: d.demande_le }));
    }
    return out;
  });

  r.post('/api/club/demande', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const actuel = h.statutClub(u.id);
    if (actuel === 'membre') return { ok: true, statut: 'membre' };
    if (actuel === 'en_attente') return { ok: true, statut: 'en_attente' };
    base.run('INSERT OR REPLACE INTO club (utilisateur_id, statut, message, demande_le) VALUES (?, ?, ?, ?)', u.id, 'en_attente', texteCourt(b.message, 300) || null, h.maintenant());
    for (const a of base.all('SELECT id, courriel FROM utilisateurs')) {
      if (h.role(a.courriel) === 'admin') h.notifier(a.id, 'club', `${u.nom} demande à rejoindre le Club BENEX ATHLETIC`, '#/club/club', u.id);
    }
    return { ok: true, statut: 'en_attente' };
  });

  r.delete('/api/club', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM club WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });

  r.post('/api/club/demandes/:uid', async (ctx) => {
    const admin = h.exigerRole(ctx, 'admin');
    const b = await lireJson(ctx.req);
    if (!['accepter', 'refuser'].includes(b.decision)) throw erreur(400, 'decision_invalide', 'Décision invalide.');
    const d = base.get("SELECT * FROM club WHERE utilisateur_id = ? AND statut = 'en_attente'", ctx.params.uid);
    if (!d) throw erreur(404, 'introuvable', 'Demande introuvable.');
    const statut = b.decision === 'accepter' ? 'membre' : 'refuse';
    base.run('UPDATE club SET statut = ?, decide_le = ?, decide_par = ? WHERE utilisateur_id = ?', statut, h.maintenant(), admin.id, d.utilisateur_id);
    h.notifier(d.utilisateur_id, 'club', statut === 'membre' ? 'Bienvenue au Club BENEX ATHLETIC : ta demande est acceptée.' : 'Ta demande d’adhésion au Club BENEX ATHLETIC n’a pas été acceptée.', '#/club');
    return { ok: true, statut };
  });

  // --- Sorties de groupe et événements -----------------------------------
  function versEvenement(e, u) {
    const nb = (st) => base.get('SELECT COUNT(*) n FROM inscriptions WHERE evenement_id = ? AND statut = ?', e.id, st).n;
    const moi = base.get('SELECT statut FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ?', e.id, u.id)?.statut || null;
    return {
      id: e.id, type: e.type, titre: e.titre, description: e.description, debut: e.debut, lieu: e.lieu,
      distanceKm: e.distance_km, niveau: e.niveau, places: e.places, reserveClub: !!e.reserve_club, annule: !!e.annule,
      inscrits: nb('inscrit'), interesses: nb('interesse'), enAttente: nb('attente'), monStatut: moi, photo: !!e.photo,
      rangAttente: moi === 'attente' ? base.get("SELECT COUNT(*) n FROM inscriptions WHERE evenement_id = ? AND statut = 'attente' AND cree_le <= (SELECT cree_le FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ?)", e.id, e.id, u.id).n : null,
    };
  }
  function lireEvenement(b, partiel = false) {
    const out = {};
    if (!partiel || b.type !== undefined) { if (!['sortie', 'evenement', 'stage'].includes(b.type)) throw erreur(400, 'champs_invalides', 'Type : sortie, stage ou événement.'); out.type = b.type; }
    if (!partiel || b.titre !== undefined) { out.titre = texteCourt(b.titre, 80); if (out.titre.length < 3) throw erreur(400, 'champs_invalides', 'Titre trop court.'); }
    if (!partiel || b.debut !== undefined) { out.debut = Number(b.debut); if (!Number.isFinite(out.debut)) throw erreur(400, 'champs_invalides', 'Date et heure invalides.'); }
    if (!partiel || b.lieu !== undefined) { out.lieu = texteCourt(b.lieu, 120); if (out.lieu.length < 2) throw erreur(400, 'champs_invalides', 'Indique le lieu.'); }
    if (b.description !== undefined) out.description = texteCourt(b.description, 1000) || null;
    if (b.distanceKm !== undefined) out.distance_km = b.distanceKm === null || b.distanceKm === '' ? null : Math.max(0, Math.min(400, Number(b.distanceKm))) || null;
    if (b.niveau !== undefined) out.niveau = texteCourt(b.niveau, 60) || null;
    if (b.places !== undefined) out.places = b.places === null || b.places === '' ? null : Math.max(1, Math.round(Number(b.places))) || null;
    if (b.reserveClub !== undefined) out.reserve_club = b.reserveClub ? 1 : 0;
    if (b.annule !== undefined) out.annule = b.annule ? 1 : 0;
    return out;
  }

  r.get('/api/evenements', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT * FROM evenements WHERE debut > ? ORDER BY debut', h.maintenant() - 6 * 3600e3).map((e) => versEvenement(e, u));
  });
  r.get('/api/evenements/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
    if (!e) throw erreur(404, 'introuvable', 'Événement introuvable.');
    const out = versEvenement(e, u);
    if (u.role === 'admin') out.participants = base.all('SELECT utilisateur_id, statut FROM inscriptions WHERE evenement_id = ?', e.id).map((x) => ({ ...h.auteur(x.utilisateur_id), statut: x.statut }));
    const c = base.get('SELECT id, statut FROM competitions WHERE evenement_id = ?', e.id);
    out.competition = c && (c.statut !== 'preparation' || u.role === 'admin') ? { id: c.id, statut: c.statut } : null;
    return out;
  });
  r.post('/api/evenements', async (ctx) => {
    const u = h.exigerRole(ctx, 'admin');
    const v = lireEvenement(await lireJson(ctx.req));
    const id = h.id();
    base.run('INSERT INTO evenements (id, type, titre, description, debut, lieu, distance_km, niveau, places, reserve_club, cree_par, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, v.type, v.titre, v.description ?? null, v.debut, v.lieu, v.distance_km ?? null, v.niveau ?? null, v.places ?? null, v.reserve_club ?? 0, u.id, h.maintenant());
    ctx.statut = 201;
    return { ok: true, id };
  });
  r.patch('/api/evenements/:id', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
    if (!e) throw erreur(404, 'introuvable', 'Événement introuvable.');
    const v = lireEvenement(await lireJson(ctx.req), true);
    const cles = Object.keys(v);
    if (cles.length) base.run(`UPDATE evenements SET ${cles.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...cles.map((k) => v[k]), e.id);
    if (v.annule === 1 && !e.annule) {
      for (const x of base.all('SELECT utilisateur_id FROM inscriptions WHERE evenement_id = ?', e.id)) h.notifier(x.utilisateur_id, 'evenement', `« ${e.titre} » est annulé.`, `#/evenement/${e.id}`);
    }
    return { ok: true };
  });
  r.post('/api/evenements/:id/inscription', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
    if (!e) throw erreur(404, 'introuvable', 'Événement introuvable.');
    if (e.annule) throw erreur(400, 'annule', 'Cet événement est annulé.');
    if (e.debut < h.maintenant()) throw erreur(400, 'passe', 'Cet événement a déjà commencé.');
    const statut = b.statut === 'interesse' ? 'interesse' : 'inscrit';
    if (statut === 'inscrit') {
      if (e.reserve_club && h.statutClub(u.id) !== 'membre') throw erreur(403, 'reserve_club', 'Réservé aux membres du Club BENEX ATHLETIC.');
      const deja = base.get('SELECT statut FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ?', e.id, u.id)?.statut === 'inscrit';
      const n = base.get("SELECT COUNT(*) n FROM inscriptions WHERE evenement_id = ? AND statut = 'inscrit'", e.id).n;
      if (!deja && e.places && n >= e.places) {
        // Complet : liste d'attente (ordre d'arrivée), avec promotion automatique si une place se libère.
        const dejaAttente = base.get("SELECT 1 FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ? AND statut = 'attente'", e.id, u.id);
        if (!dejaAttente) base.run('INSERT OR REPLACE INTO inscriptions (evenement_id, utilisateur_id, statut, cree_le) VALUES (?, ?, ?, ?)', e.id, u.id, 'attente', h.maintenant());
        return { ok: true, statut: 'attente' };
      }
    }
    base.run('INSERT OR REPLACE INTO inscriptions (evenement_id, utilisateur_id, statut, cree_le) VALUES (?, ?, ?, ?)', e.id, u.id, statut, h.maintenant());
    return { ok: true, statut };
  });
  r.put('/api/evenements/:id/photo', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
    if (!e) throw erreur(404, 'introuvable', 'Événement introuvable.');
    let propre;
    try { propre = nettoyerJpeg(await lireCorps(ctx.req, 6 * 1024 * 1024)); } catch (x) { throw x.statut ? x : erreur(400, 'image_invalide', x.message); }
    const id = h.id();
    writeFileSync(path.join(h.dossierPhotos, `${id}.jpg`), propre);
    base.run('UPDATE evenements SET photo = ? WHERE id = ?', id, e.id);
    if (e.photo) try { unlinkSync(path.join(h.dossierPhotos, `${e.photo}.jpg`)); } catch { /* déjà absente */ }
    return { ok: true };
  });
  r.get('/api/evenements/:id/photo', (ctx) => {
    h.exigerConnexion(ctx);
    const e = base.get('SELECT photo FROM evenements WHERE id = ?', ctx.params.id);
    if (!e?.photo) throw erreur(404, 'introuvable', 'Pas de photo.');
    ctx.fini = true;
    ctx.res.writeHead(200, { ...ctx.entetes, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' });
    ctx.res.end(readFileSync(path.join(h.dossierPhotos, `${e.photo}.jpg`)));
  });
  r.delete('/api/evenements/:id/inscription', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const avant = base.get('SELECT statut FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ?', ctx.params.id, u.id)?.statut;
    base.run('DELETE FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ?', ctx.params.id, u.id);
    if (avant === 'inscrit') {
      const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
      const suivant = base.get("SELECT utilisateur_id FROM inscriptions WHERE evenement_id = ? AND statut = 'attente' ORDER BY cree_le LIMIT 1", ctx.params.id);
      if (e && !e.annule && suivant) {
        base.run("UPDATE inscriptions SET statut = 'inscrit' WHERE evenement_id = ? AND utilisateur_id = ?", ctx.params.id, suivant.utilisateur_id);
        h.notifier(suivant.utilisateur_id, 'evenement', `Une place s’est libérée : tu es inscrit·e à « ${e.titre} ».`, `#/evenement/${e.id}`);
      }
    }
    return { ok: true };
  });

  // --- Défis -------------------------------------------------------------
  function valeur(defi, uid) {
    const sports = JSON.parse(defi.sports);
    // Classement visible par les autres : sans les sorties importées de Strava (règles de son API).
    const acts = base.all("SELECT sport, resume FROM activites WHERE utilisateur_id = ? AND jour >= ? AND jour <= ? AND doublon_de IS NULL AND source <> 'strava'", uid, defi.debut, defi.fin)
      .filter((a) => sports.includes(a.sport)).map((a) => JSON.parse(a.resume));
    if (defi.mesure === 'distance') return acts.reduce((s, a) => s + (a.distanceM || 0), 0) / 1000;
    if (defi.mesure === 'duree') return acts.reduce((s, a) => s + a.dureeMs, 0) / 3600e3;
    return acts.length;
  }
  function versDefi(d, u) {
    const parts = base.all('SELECT utilisateur_id, visible FROM participations WHERE defi_id = ?', d.id);
    const moi = parts.find((p) => p.utilisateur_id === u.id);
    const valeurs = parts.map((p) => ({ ...p, valeur: valeur(d, p.utilisateur_id) }));
    const classement = valeurs.filter((p) => p.visible && (p.utilisateur_id === u.id || !h.bloque(u.id, p.utilisateur_id))).sort((a, b) => b.valeur - a.valeur).slice(0, 20)
      .map((p) => ({ ...h.auteur(p.utilisateur_id), valeur: Math.round(p.valeur * 100) / 100 }));
    return {
      id: d.id, titre: d.titre, description: d.description, mode: d.mode, mesure: d.mesure, cible: d.cible,
      sports: JSON.parse(d.sports), debut: d.debut, fin: d.fin, annule: !!d.annule,
      participants: parts.length, participe: !!moi, visible: moi ? !!moi.visible : null,
      maValeur: moi ? Math.round(valeur(d, u.id) * 100) / 100 : null,
      totalCollectif: d.mode === 'collectif' ? Math.round(valeurs.reduce((s, p) => s + p.valeur, 0) * 100) / 100 : null,
      classement,
    };
  }
  r.get('/api/defis', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const depuis = new Date(h.maintenant() - 30 * 864e5).toISOString().slice(0, 10);
    return base.all('SELECT * FROM defis WHERE fin >= ? AND annule = 0 ORDER BY debut', depuis).map((d) => versDefi(d, u));
  });
  r.post('/api/defis', async (ctx) => {
    const u = h.exigerRole(ctx, 'admin');
    const b = await lireJson(ctx.req);
    const titre = texteCourt(b.titre, 80);
    const sports = Array.isArray(b.sports) ? b.sports.filter((s) => SPORTS.some((x) => x.id === s)) : [];
    if (titre.length < 3) throw erreur(400, 'champs_invalides', 'Titre trop court.');
    if (!['individuel', 'collectif'].includes(b.mode)) throw erreur(400, 'champs_invalides', 'Mode : individuel ou collectif.');
    if (!['distance', 'duree', 'sorties'].includes(b.mesure)) throw erreur(400, 'champs_invalides', 'Mesure : distance, durée ou sorties.');
    const cible = Number(b.cible);
    if (!(cible > 0 && cible < 1e6)) throw erreur(400, 'champs_invalides', 'Objectif invalide.');
    if (!sports.length) throw erreur(400, 'champs_invalides', 'Choisis au moins un sport.');
    if (!isoValide(b.debut) || !isoValide(b.fin) || b.fin < b.debut) throw erreur(400, 'champs_invalides', 'Dates invalides.');
    const id = h.id();
    base.run('INSERT INTO defis (id, titre, description, mode, mesure, cible, sports, debut, fin, cree_par, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, titre, texteCourt(b.description, 600) || null, b.mode, b.mesure, cible, JSON.stringify(sports), b.debut, b.fin, u.id, h.maintenant());
    ctx.statut = 201;
    return { ok: true, id };
  });
  r.delete('/api/defis/:id', (ctx) => {
    h.exigerRole(ctx, 'admin');
    base.run('UPDATE defis SET annule = 1 WHERE id = ?', ctx.params.id);
    return { ok: true };
  });
  r.post('/api/defis/:id/participation', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const d = base.get('SELECT * FROM defis WHERE id = ? AND annule = 0', ctx.params.id);
    if (!d) throw erreur(404, 'introuvable', 'Défi introuvable.');
    base.run('INSERT OR REPLACE INTO participations (defi_id, utilisateur_id, visible, cree_le) VALUES (?, ?, ?, ?)', d.id, u.id, b.visible === false ? 0 : 1, h.maintenant());
    return { ok: true };
  });
  r.delete('/api/defis/:id/participation', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM participations WHERE defi_id = ? AND utilisateur_id = ?', ctx.params.id, u.id);
    return { ok: true };
  });
}
