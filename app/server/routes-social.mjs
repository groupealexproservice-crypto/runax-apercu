// Relations entre membres : profils, abonnements (avec demandes pour les profils privés),
// blocage, messages privés, groupes de membres et discussions (Club BENEX ATHLETIC et groupes).
// Règles communes : un compte bloqué (dans un sens ou l'autre) n'existe plus pour l'autre ;
// les comptes de test et les comptes réels ne se voient pas.

import { erreur, lireJson } from './http.mjs';
import { versListe } from './routes-activites.mjs';
import { creerLimiteur } from './securite.mjs';

const texte = (s, max) => String(s || '').trim().slice(0, max);

export function routesSocial(r, h) {
  const { base } = h;

  function membre(ctx, id) {
    if (id === ctx.utilisateur.id) return base.get('SELECT * FROM utilisateurs WHERE id = ?', id);
    const m = base.get('SELECT * FROM utilisateurs WHERE id = ?', id);
    if (!m || h.estTest(m.courriel) !== ctx.utilisateur.test) throw erreur(404, 'introuvable', 'Membre introuvable.');
    if (base.get('SELECT 1 FROM blocages WHERE bloqueur_id = ? AND bloque_id = ?', id, ctx.utilisateur.id)) throw erreur(404, 'introuvable', 'Membre introuvable.');
    return m;
  }
  const relation = (moi, id) => ({
    suit: base.get('SELECT statut FROM abonnements WHERE suiveur_id = ? AND suivi_id = ?', moi, id)?.statut || null,
    suitMoi: h.suit(id, moi),
    bloque: !!base.get('SELECT 1 FROM blocages WHERE bloqueur_id = ? AND bloque_id = ?', moi, id),
  });
  const accesProfil = (ctx, m) => m.id === ctx.utilisateur.id || JSON.parse(m.profil).profilPublic === true || h.suit(ctx.utilisateur.id, m.id);
  const compteurs = (id) => ({
    abonnes: base.get("SELECT COUNT(*) n FROM abonnements WHERE suivi_id = ? AND statut = 'accepte'", id).n,
    abonnements: base.get("SELECT COUNT(*) n FROM abonnements WHERE suiveur_id = ? AND statut = 'accepte'", id).n,
  });

  // --- Recherche et profils ----------------------------------------------
  r.get('/api/membres', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const q = texte(ctx.url.searchParams.get('q'), 40).toLowerCase();
    if (q.length < 2) return [];
    return base.all('SELECT id, nom, courriel FROM utilisateurs WHERE id <> ? AND lower(nom) LIKE ? ORDER BY nom LIMIT 60', u.id, `%${q.replace(/[%_]/g, '')}%`)
      .filter((m) => h.compatibles(ctx, m.id)).slice(0, 20)
      .map((m) => ({ ...h.auteur(m.id), relation: relation(u.id, m.id) }));
  });

  r.get('/api/membres/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const m = membre(ctx, ctx.params.id);
    const p = JSON.parse(m.profil);
    const acces = accesProfil(ctx, m);
    const rel = m.id === u.id ? null : relation(u.id, m.id);
    const out = { ...h.auteur(m.id), soi: m.id === u.id, relation: rel, acces: acces && !rel?.bloque, compteurs: compteurs(m.id), club: h.statutClub(m.id) === 'membre' };
    if (out.acces) {
      out.bio = p.bio || '';
      out.sports = p.sports || [];
      const acts = base.all("SELECT * FROM activites WHERE utilisateur_id = ? AND (visibilite <> 'prive' OR utilisateur_id = ?) ORDER BY debut DESC LIMIT 200", m.id, u.id)
        .filter((a) => h.peutVoir(ctx, a));
      out.activites = acts.slice(0, 30).map((a) => versListe(base, a, { proprietaire: a.utilisateur_id === u.id }));
      out.totaux = { nb: acts.length, distanceM: acts.reduce((s, a) => s + (JSON.parse(a.resume).distanceM || 0), 0) };
    }
    return out;
  });

  function listeRelation(ctx, sql) {
    h.exigerConnexion(ctx);
    const m = membre(ctx, ctx.params.id);
    if (!accesProfil(ctx, m)) throw erreur(403, 'profil_prive', 'Ce profil est privé.');
    return base.all(sql, m.id).filter((x) => h.compatibles(ctx, x.id) || x.id === ctx.utilisateur.id)
      .map((x) => ({ ...h.auteur(x.id), relation: x.id === ctx.utilisateur.id ? null : relation(ctx.utilisateur.id, x.id) }));
  }
  r.get('/api/membres/:id/abonnes', (ctx) => listeRelation(ctx, "SELECT suiveur_id id FROM abonnements WHERE suivi_id = ? AND statut = 'accepte' ORDER BY cree_le DESC"));
  r.get('/api/membres/:id/abonnements', (ctx) => listeRelation(ctx, "SELECT suivi_id id FROM abonnements WHERE suiveur_id = ? AND statut = 'accepte' ORDER BY cree_le DESC"));

  // --- Abonnements ----------------------------------------------------------
  // Au plus 60 nouvelles demandes d'abonnement par heure et par membre (harcèlement par demandes répétées).
  const demandesMembre = creerLimiteur({ fenetreMs: 3600e3, max: 60, base, nom: 'abonnements-membre' });
  r.post('/api/membres/:id/suivre', (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (ctx.params.id === u.id) throw erreur(400, 'soi', 'Tu ne peux pas te suivre toi-même.');
    const m = membre(ctx, ctx.params.id);
    if (h.bloque(u.id, m.id)) throw erreur(403, 'bloque', 'Débloque ce compte pour le suivre.');
    const deja = base.get('SELECT statut FROM abonnements WHERE suiveur_id = ? AND suivi_id = ?', u.id, m.id);
    if (deja) return { statut: deja.statut };
    if (demandesMembre.depasse(u.id)) throw erreur(429, 'trop_de_demandes', 'Tu fais beaucoup de demandes d’abonnement : réessaie plus tard.');
    demandesMembre.noter(u.id);
    const statut = JSON.parse(m.profil).profilPublic === true ? 'accepte' : 'en_attente';
    base.run('INSERT INTO abonnements (suiveur_id, suivi_id, statut, cree_le) VALUES (?, ?, ?, ?)', u.id, m.id, statut, Date.now());
    h.notifier(m.id, statut === 'accepte' ? 'abonne' : 'demande', statut === 'accepte' ? `${u.nom} te suit` : `${u.nom} demande à te suivre`, statut === 'accepte' ? `#/membre/${u.id}` : '#/relations/demandes', u.id);
    return { statut };
  });
  r.delete('/api/membres/:id/suivre', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM abonnements WHERE suiveur_id = ? AND suivi_id = ?', u.id, ctx.params.id);
    return { ok: true };
  });
  r.delete('/api/abonnes/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM abonnements WHERE suiveur_id = ? AND suivi_id = ?', ctx.params.id, u.id);
    return { ok: true };
  });
  r.get('/api/demandes', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all("SELECT suiveur_id, cree_le FROM abonnements WHERE suivi_id = ? AND statut = 'en_attente' ORDER BY cree_le DESC", u.id)
      .filter((d) => h.compatibles(ctx, d.suiveur_id)).map((d) => ({ ...h.auteur(d.suiveur_id), demandeLe: d.cree_le }));
  });
  r.post('/api/demandes/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const d = base.get("SELECT * FROM abonnements WHERE suiveur_id = ? AND suivi_id = ? AND statut = 'en_attente'", ctx.params.id, u.id);
    if (!d) throw erreur(404, 'introuvable', 'Demande introuvable.');
    if (b.decision === 'accepter') {
      base.run("UPDATE abonnements SET statut = 'accepte' WHERE suiveur_id = ? AND suivi_id = ?", d.suiveur_id, u.id);
      h.notifier(d.suiveur_id, 'abonnement', `${u.nom} a accepté ta demande d’abonnement`, `#/membre/${u.id}`, u.id);
    } else base.run('DELETE FROM abonnements WHERE suiveur_id = ? AND suivi_id = ?', d.suiveur_id, u.id);
    return { ok: true };
  });

  // --- Blocage ------------------------------------------------------------------
  r.post('/api/membres/:id/blocage', (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (ctx.params.id === u.id) throw erreur(400, 'soi', 'Action impossible.');
    const m = base.get('SELECT id FROM utilisateurs WHERE id = ?', ctx.params.id);
    if (!m) throw erreur(404, 'introuvable', 'Membre introuvable.');
    base.transaction(() => {
      base.run('INSERT OR IGNORE INTO blocages (bloqueur_id, bloque_id, cree_le) VALUES (?, ?, ?)', u.id, m.id, Date.now());
      base.run('DELETE FROM abonnements WHERE (suiveur_id = ? AND suivi_id = ?) OR (suiveur_id = ? AND suivi_id = ?)', u.id, m.id, m.id, u.id);
    });
    return { ok: true };
  });
  r.delete('/api/membres/:id/blocage', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM blocages WHERE bloqueur_id = ? AND bloque_id = ?', u.id, ctx.params.id);
    return { ok: true };
  });
  r.get('/api/blocages', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT bloque_id FROM blocages WHERE bloqueur_id = ? ORDER BY cree_le DESC', u.id).map((b) => h.auteur(b.bloque_id));
  });

  // --- Messages privés --------------------------------------------------------
  /** Qui peut écrire à qui : jamais en cas de blocage ; sinon selon le réglage du destinataire. */
  function peutEcrire(ctx, dest, conv) {
    if (dest === ctx.utilisateur.id) return 'Tu ne peux pas t’écrire à toi-même.';
    if (!h.compatibles(ctx, dest)) return 'Tu ne peux pas écrire à ce membre.';
    const reglage = h.profilDe(dest).messages || 'abonnements';
    const aDejaEcrit = conv && base.get('SELECT 1 FROM messages WHERE conversation_id = ? AND auteur_id = ?', conv.id, dest);
    if (aDejaEcrit) return null;
    if (reglage === 'personne') return 'Ce membre ne reçoit pas de messages.';
    if (reglage === 'abonnements' && !h.suit(dest, ctx.utilisateur.id)) return 'Ce membre ne reçoit des messages que des personnes qu’il suit.';
    return null;
  }
  const paire = (a, b) => (a < b ? [a, b] : [b, a]);
  function conversation(ctx, id) {
    const c = base.get('SELECT * FROM conversations WHERE id = ?', id);
    if (!c || (c.a_id !== ctx.utilisateur.id && c.b_id !== ctx.utilisateur.id)) throw erreur(404, 'introuvable', 'Conversation introuvable.');
    return { ...c, autre: c.a_id === ctx.utilisateur.id ? c.b_id : c.a_id };
  }
  // Au plus 30 messages par minute et par membre (anti-spam), quel que soit le destinataire.
  const envoisMembre = creerLimiteur({ fenetreMs: 60e3, max: 30, base, nom: 'messages-membre' });
  // Au plus 10 nouvelles conversations par heure et par membre (démarchage de inconnus).
  const nouvellesConversations = creerLimiteur({ fenetreMs: 3600e3, max: 10, base, nom: 'conversations-nouvelles' });
  const LIMITE_FIL = 200;
  /** Le destinataire `uid` peut-il voir la sortie `a` ? (mêmes règles que le fil : visibilité, blocage, comptes de test) */
  const destinataireVoit = (uid, a) => h.peutVoir({ utilisateur: { id: uid, test: h.profilDe(uid)?.test } }, a);
  function ecrire(ctx, c, b = {}) {
    const u = ctx.utilisateur;
    const cle = typeof b.cle === 'string' && b.cle.length >= 8 && b.cle.length <= 80 ? b.cle : null;
    if (cle) {
      const deja = base.get('SELECT id, conversation_id FROM messages WHERE auteur_id = ? AND cle = ?', u.id, cle);
      if (deja) return deja.id; // renvoi réseau ou double appui : rien n'est ajouté
    }
    const t = texte(b.texte, 2000) || '';
    let activite = null;
    if (b.activite) {
      activite = base.get('SELECT * FROM activites WHERE id = ?', String(b.activite));
      if (!activite || !h.peutVoir(ctx, activite)) throw erreur(404, 'introuvable', 'Sortie introuvable.');
      if (activite.utilisateur_id !== u.id && activite.visibilite === 'prive') throw erreur(404, 'introuvable', 'Sortie introuvable.');
      if (!destinataireVoit(c.autre, activite)) {
        throw erreur(403, 'partage_impossible', 'Ce membre ne peut pas voir cette sortie. Publie-la d’abord (abonnés, Club ou membres) : BENEX ATHLETIC ne rend jamais une sortie privée visible par un message.');
      }
    }
    if (!t && !activite) throw erreur(400, 'texte_vide', 'Écris un message.');
    const refus = peutEcrire(ctx, c.autre, c);
    if (refus) throw erreur(403, 'messages_refuses', refus);
    if (envoisMembre.depasse(u.id)) throw erreur(429, 'trop_de_messages', 'Tu envoies beaucoup de messages : patiente une minute.');
    envoisMembre.noter(u.id);
    // Une notification par série : seulement si le destinataire n'a pas déjà un message non lu ici.
    const enAttente = base.get('SELECT COUNT(*) n FROM messages WHERE conversation_id = ? AND auteur_id = ? AND lu = 0', c.id, u.id).n;
    const id = h.id();
    base.run('INSERT INTO messages (id, conversation_id, auteur_id, texte, cree_le, cle, activite_id) VALUES (?, ?, ?, ?, ?, ?, ?)', id, c.id, u.id, t, Date.now(), cle, activite?.id || null);
    base.run('UPDATE conversations SET maj_le = ? WHERE id = ?', Date.now(), c.id);
    if (!enAttente) h.notifier(c.autre, 'message', activite ? `${u.nom} t’a envoyé une sortie` : `Nouveau message de ${u.nom}`, `#/messages/${c.id}`, u.id);
    return id;
  }
  /** Sortie jointe à un message, vue par `ctx` : résumé seulement si elle lui est (encore) visible. */
  function sortieJointe(ctx, aid) {
    if (!aid) return null;
    const a = base.get('SELECT * FROM activites WHERE id = ?', aid);
    if (!a || !h.peutVoir(ctx, a)) return { id: aid, indisponible: true };
    const l = versListe(base, a, { proprietaire: a.utilisateur_id === ctx.utilisateur.id });
    return { id: a.id, titre: l.titre, sport: l.sport, jour: l.jour, distanceM: l.distanceM, dureeMs: l.dureeMs, auteur: h.auteur(a.utilisateur_id) };
  }
  r.get('/api/conversations', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT * FROM conversations WHERE a_id = ? OR b_id = ? ORDER BY maj_le DESC', u.id, u.id).map((c) => {
      const autre = c.a_id === u.id ? c.b_id : c.a_id;
      const dernier = base.get('SELECT texte, auteur_id, cree_le, activite_id FROM messages WHERE conversation_id = ? AND supprime_le IS NULL ORDER BY cree_le DESC LIMIT 1', c.id);
      // Conversation masquée : elle ne revient qu'avec un message plus récent que le masquage.
      const masque = base.get('SELECT masque_le FROM conversation_etats WHERE conversation_id = ? AND utilisateur_id = ?', c.id, u.id)?.masque_le;
      if (masque && (!dernier || dernier.cree_le <= masque)) return { id: c.id, dernier: null };
      return {
        id: c.id, autre: h.auteur(autre), bloque: h.bloque(u.id, autre), dernier: dernier ? { texte: (dernier.texte || (dernier.activite_id ? 'Sortie partagée' : '')).slice(0, 120), deMoi: dernier.auteur_id === u.id, creeLe: dernier.cree_le } : null,
        nonLus: base.get('SELECT COUNT(*) n FROM messages WHERE conversation_id = ? AND auteur_id <> ? AND lu = 0 AND supprime_le IS NULL', c.id, u.id).n,
      };
    }).filter((c) => c.dernier);
  });
  r.post('/api/conversations', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const dest = String(b.destinataire || '');
    if (!base.get('SELECT 1 FROM utilisateurs WHERE id = ?', dest)) throw erreur(404, 'introuvable', 'Membre introuvable.');
    const [a, z] = paire(u.id, dest);
    let c = base.get('SELECT * FROM conversations WHERE a_id = ? AND b_id = ?', a, z);
    const refus = peutEcrire(ctx, dest, c);
    if (refus) throw erreur(403, 'messages_refuses', refus);
    if (!c) {
      if (nouvellesConversations.depasse(u.id)) throw erreur(429, 'trop_de_conversations', 'Tu as ouvert beaucoup de conversations : réessaie plus tard.');
      nouvellesConversations.noter(u.id);
      const id = h.id();
      base.run('INSERT INTO conversations (id, a_id, b_id, cree_le, maj_le) VALUES (?, ?, ?, ?, ?)', id, a, z, Date.now(), Date.now());
      c = base.get('SELECT * FROM conversations WHERE id = ?', id);
    }
    ecrire(ctx, { ...c, autre: dest }, b);
    ctx.statut = 201;
    return { id: c.id };
  });
  /** « Vu » : seulement si les deux membres ont activé les accusés de lecture (désactivés par défaut, réciproques). */
  const accuses = (ctx, c) => ctx.utilisateur.profil?.accusesLecture === true && h.profilDe(c.autre)?.accusesLecture === true;
  function versMessage(ctx, c, m) {
    const deMoi = m.auteur_id === ctx.utilisateur.id;
    if (m.supprime_le) return { id: m.id, deMoi, supprime: true, creeLe: m.cree_le };
    return { id: m.id, deMoi, texte: m.texte, creeLe: m.cree_le, ...(deMoi && accuses(ctx, c) ? { vu: !!m.lu } : {}), activite: sortieJointe(ctx, m.activite_id) };
  }
  // Interrogation légère (sondage) : messages plus récents que le curseur « cree_le:id ». Ne marque rien comme lu.
  r.get('/api/conversations/:id/nouveaux', (ctx) => {
    h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    const [t, id] = String(ctx.url.searchParams.get('apres') || '0:').split(':');
    const lignes = base.all('SELECT id, auteur_id, texte, cree_le, lu, activite_id, supprime_le FROM messages WHERE conversation_id = ? AND (cree_le > ? OR (cree_le = ? AND id > ?)) ORDER BY cree_le, id LIMIT 100', c.id, Number(t) || 0, Number(t) || 0, id || '');
    const dernier = lignes.at(-1);
    return { messages: lignes.map((m) => versMessage(ctx, c, m)), curseur: dernier ? `${dernier.cree_le}:${dernier.id}` : (ctx.url.searchParams.get('apres') || null), bloque: h.bloque(ctx.utilisateur.id, c.autre) };
  });
  // Lecture explicite (sans ouvrir la conversation).
  r.post('/api/conversations/:id/lu', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    base.run('UPDATE messages SET lu = 1 WHERE conversation_id = ? AND auteur_id <> ?', c.id, u.id);
    return { ok: true };
  });
  r.post('/api/conversations/:id/masquer', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    base.run('INSERT INTO conversation_etats (conversation_id, utilisateur_id, masque_le) VALUES (?, ?, ?) ON CONFLICT(conversation_id, utilisateur_id) DO UPDATE SET masque_le = excluded.masque_le', c.id, u.id, Date.now());
    return { ok: true };
  });
  r.delete('/api/conversations/:id/masquer', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    base.run('DELETE FROM conversation_etats WHERE conversation_id = ? AND utilisateur_id = ?', c.id, u.id);
    return { ok: true };
  });
  // Suppression d'un de ses messages : le contenu est effacé pour les deux membres (une trace « supprimé » demeure).
  r.delete('/api/conversations/:id/messages/:mid', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    const m = base.get('SELECT id, auteur_id FROM messages WHERE id = ? AND conversation_id = ?', ctx.params.mid, c.id);
    if (!m) throw erreur(404, 'introuvable', 'Message introuvable.');
    if (m.auteur_id !== u.id) throw erreur(403, 'interdit', 'Tu ne peux supprimer que tes propres messages.');
    base.run("UPDATE messages SET texte = '', activite_id = NULL, supprime_le = ? WHERE id = ?", Date.now(), m.id);
    return { ok: true };
  });
  r.get('/api/conversations/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    base.run('UPDATE messages SET lu = 1 WHERE conversation_id = ? AND auteur_id <> ?', c.id, u.id);
    // Les messages les plus récents (et non les plus anciens) ; « avant » charge la page précédente.
    const avant = Number(ctx.url.searchParams.get('avant')) || Number.MAX_SAFE_INTEGER;
    const lignes = base.all('SELECT id, auteur_id, texte, cree_le, lu, activite_id, supprime_le FROM messages WHERE conversation_id = ? AND cree_le < ? ORDER BY cree_le DESC, rowid DESC LIMIT ?', c.id, avant, LIMITE_FIL + 1);
    const plusAnciens = lignes.length > LIMITE_FIL;
    return {
      id: c.id, autre: h.auteur(c.autre), bloque: h.bloque(u.id, c.autre), peutEcrire: !peutEcrire(ctx, c.autre, c), raison: peutEcrire(ctx, c.autre, c),
      plusAnciens,
      messages: lignes.slice(0, LIMITE_FIL).reverse()
        .map((m) => versMessage(ctx, c, m)),
    };
  });
  r.post('/api/conversations/:id/messages', async (ctx) => {
    h.exigerConnexion(ctx);
    const c = conversation(ctx, ctx.params.id);
    const b = await lireJson(ctx.req);
    ctx.statut = 201;
    return { id: ecrire(ctx, c, b) };
  });

  // --- Groupes de membres -------------------------------------------------------
  const statutGroupe = (gid, uid) => base.get('SELECT role, statut FROM groupe_membres WHERE groupe_id = ? AND utilisateur_id = ?', gid, uid) || null;
  function groupe(ctx, id) {
    const g = base.get('SELECT * FROM groupes WHERE id = ?', id);
    if (!g) throw erreur(404, 'introuvable', 'Groupe introuvable.');
    return g;
  }
  function versGroupe(g, u) {
    const moi = statutGroupe(g.id, u.id);
    return {
      id: g.id, nom: g.nom, description: g.description, prive: !!g.prive,
      membres: base.get("SELECT COUNT(*) n FROM groupe_membres WHERE groupe_id = ? AND statut = 'membre'", g.id).n,
      monStatut: moi?.statut || null, monRole: moi?.role || null,
    };
  }
  r.get('/api/groupes', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT * FROM groupes ORDER BY cree_le DESC LIMIT 200')
      .filter((g) => !g.createur_id || h.compatibles(ctx, g.createur_id) || g.createur_id === u.id)
      .map((g) => versGroupe(g, u));
  });
  r.post('/api/groupes', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const nom = texte(b.nom, 60);
    if (nom.length < 3) throw erreur(400, 'champs_invalides', 'Nom du groupe : 3 caractères au moins.', { nom: '3 caractères au moins.' });
    const id = h.id();
    base.transaction(() => {
      base.run('INSERT INTO groupes (id, nom, description, prive, createur_id, cree_le) VALUES (?, ?, ?, ?, ?, ?)', id, nom, texte(b.description, 600) || null, b.prive ? 1 : 0, u.id, Date.now());
      base.run("INSERT INTO groupe_membres (groupe_id, utilisateur_id, role, statut, cree_le) VALUES (?, ?, 'admin', 'membre', ?)", id, u.id, Date.now());
    });
    ctx.statut = 201;
    return { id };
  });
  r.get('/api/groupes/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const g = groupe(ctx, ctx.params.id);
    const out = versGroupe(g, u);
    if (!g.prive || out.monStatut === 'membre') {
      out.liste = base.all("SELECT utilisateur_id, role FROM groupe_membres WHERE groupe_id = ? AND statut = 'membre'", g.id)
        .filter((m) => m.utilisateur_id === u.id || h.compatibles(ctx, m.utilisateur_id)).map((m) => ({ ...h.auteur(m.utilisateur_id), role: m.role }));
    }
    if (out.monRole === 'admin') {
      out.demandes = base.all("SELECT utilisateur_id FROM groupe_membres WHERE groupe_id = ? AND statut = 'en_attente'", g.id).map((m) => h.auteur(m.utilisateur_id));
    }
    return out;
  });
  r.post('/api/groupes/:id/adhesion', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const g = groupe(ctx, ctx.params.id);
    const actuel = statutGroupe(g.id, u.id);
    if (actuel) return { statut: actuel.statut };
    const statut = g.prive ? 'en_attente' : 'membre';
    base.run("INSERT INTO groupe_membres (groupe_id, utilisateur_id, role, statut, cree_le) VALUES (?, ?, 'membre', ?, ?)", g.id, u.id, statut, Date.now());
    if (statut === 'en_attente') {
      for (const a of base.all("SELECT utilisateur_id FROM groupe_membres WHERE groupe_id = ? AND role = 'admin'", g.id)) h.notifier(a.utilisateur_id, 'groupe', `${u.nom} demande à rejoindre « ${g.nom} »`, `#/groupe/${g.id}`, u.id);
    }
    return { statut };
  });
  r.delete('/api/groupes/:id/adhesion', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const g = groupe(ctx, ctx.params.id);
    const s = statutGroupe(g.id, u.id);
    if (s?.role === 'admin' && base.get("SELECT COUNT(*) n FROM groupe_membres WHERE groupe_id = ? AND role = 'admin'", g.id).n === 1
      && base.get("SELECT COUNT(*) n FROM groupe_membres WHERE groupe_id = ? AND statut = 'membre'", g.id).n > 1) {
      throw erreur(400, 'dernier_admin', 'Tu es le seul administrateur : supprime le groupe ou attends qu’un autre administrateur soit nommé.');
    }
    base.run('DELETE FROM groupe_membres WHERE groupe_id = ? AND utilisateur_id = ?', g.id, u.id);
    if (!base.get('SELECT 1 FROM groupe_membres WHERE groupe_id = ?', g.id)) base.run('DELETE FROM groupes WHERE id = ?', g.id);
    return { ok: true };
  });
  r.post('/api/groupes/:id/demandes/:uid', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const g = groupe(ctx, ctx.params.id);
    if (statutGroupe(g.id, u.id)?.role !== 'admin') throw erreur(403, 'interdit', 'Réservé aux administrateurs du groupe.');
    const b = await lireJson(ctx.req);
    if (b.decision === 'accepter') {
      base.run("UPDATE groupe_membres SET statut = 'membre' WHERE groupe_id = ? AND utilisateur_id = ? AND statut = 'en_attente'", g.id, ctx.params.uid);
      h.notifier(ctx.params.uid, 'groupe', `Ta demande pour « ${g.nom} » est acceptée`, `#/groupe/${g.id}`, u.id);
    } else base.run("DELETE FROM groupe_membres WHERE groupe_id = ? AND utilisateur_id = ? AND statut = 'en_attente'", g.id, ctx.params.uid);
    return { ok: true };
  });
  r.delete('/api/groupes/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const g = groupe(ctx, ctx.params.id);
    if (statutGroupe(g.id, u.id)?.role !== 'admin' && u.role !== 'admin') throw erreur(403, 'interdit', 'Réservé aux administrateurs du groupe.');
    base.transaction(() => {
      base.run('DELETE FROM discussions WHERE espace = ?', `groupe-${g.id}`);
      base.run('DELETE FROM groupes WHERE id = ?', g.id);
    });
    return { ok: true };
  });

  // --- Discussions (Club BENEX ATHLETIC et groupes) ----------------------------------------
  function accesEspace(ctx, espace) {
    const u = ctx.utilisateur;
    if (espace === 'club') {
      if (h.statutClub(u.id) !== 'membre' && u.role !== 'admin') throw erreur(403, 'reserve_club', 'Les échanges du Club sont réservés à ses membres.');
      return { admin: u.role === 'admin' };
    }
    const m = /^groupe-([0-9a-f-]{36})$/.exec(espace);
    if (!m) throw erreur(404, 'introuvable', 'Espace inconnu.');
    const s = statutGroupe(m[1], u.id);
    if (s?.statut !== 'membre') throw erreur(403, 'reserve_groupe', 'Les échanges du groupe sont réservés à ses membres.');
    return { admin: s.role === 'admin' || u.role === 'admin' };
  }
  r.get('/api/espaces/:espace/discussions', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const acces = accesEspace(ctx, ctx.params.espace);
    return base.all('SELECT * FROM discussions WHERE espace = ? ORDER BY cree_le DESC LIMIT 100', ctx.params.espace)
      .filter((d) => d.utilisateur_id === u.id || h.compatibles(ctx, d.utilisateur_id))
      .map((d) => ({ id: d.id, texte: d.texte, creeLe: d.cree_le, auteur: h.auteur(d.utilisateur_id), peutSupprimer: d.utilisateur_id === u.id || acces.admin }));
  });
  r.post('/api/espaces/:espace/discussions', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    accesEspace(ctx, ctx.params.espace);
    const t = texte((await lireJson(ctx.req)).texte, 2000);
    if (!t) throw erreur(400, 'texte_vide', 'Écris un message.');
    const id = h.id();
    base.run('INSERT INTO discussions (id, espace, utilisateur_id, texte, cree_le) VALUES (?, ?, ?, ?, ?)', id, ctx.params.espace, u.id, t, Date.now());
    ctx.statut = 201;
    return { id };
  });
  r.delete('/api/discussions/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const d = base.get('SELECT * FROM discussions WHERE id = ?', ctx.params.id);
    if (!d) throw erreur(404, 'introuvable', 'Message introuvable.');
    const acces = accesEspace(ctx, d.espace);
    if (d.utilisateur_id !== u.id && !acces.admin) throw erreur(403, 'interdit', 'Tu ne peux pas supprimer ce message.');
    base.run('DELETE FROM discussions WHERE id = ?', d.id);
    return { ok: true };
  });
}
