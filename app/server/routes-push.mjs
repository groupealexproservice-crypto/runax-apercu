// Abonnements aux notifications push, envoi des notifications de l'application sur le téléphone
// (par catégorie choisie par le membre) et rappel de la séance du jour à l'heure choisie.

import { createHash } from 'node:crypto';
import { erreur, lireJson } from './http.mjs';
import { adresseAutorisee, envoyerPush } from './push.mjs';
import { toutesSeances, statutSeance } from '../shared/plan.mjs';
import { dateDansFuseau } from '../shared/replanification.mjs';

// Type de notification interne → catégorie réglable par le membre.
export const CATEGORIES_PUSH = {
  coaching: 'coaching', plan: 'coaching', message: 'messages',
  evenement: 'evenements', club: 'club', groupe: 'club', invitation: 'club', admin: 'club',
  reussite: 'records', materiel: 'materiel',
  reactions: 'communaute', commentaires: 'communaute', reponse: 'communaute', abonnement: 'communaute', accepte: 'communaute', accepter: 'communaute',
};
export const PREFERENCES_PUSH = { coaching: true, messages: true, evenements: true, club: true, communaute: false, records: true, materiel: true, rappels: true, heure: '07:30' };

const heureLocale = (ms, fuseau) => new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));

export function routesPush(r, h) {
  const { base, conf } = h;
  const cles = conf.push.cles;
  const prefs = (uid) => ({ ...PREFERENCES_PUSH, ...(JSON.parse(base.get('SELECT profil FROM utilisateurs WHERE id = ?', uid)?.profil || '{}').push || {}) });

  async function pousser(uid, donnees) {
    if (!cles) return { envoyes: 0, echecs: 0 };
    let envoyes = 0, echecs = 0;
    for (const a of base.all('SELECT * FROM push_abonnements WHERE utilisateur_id = ?', uid)) {
      let res;
      try { res = await envoyerPush(cles, { endpoint: a.endpoint, p256dh: a.p256dh, auth: a.auth }, donnees); } catch { res = 'echec'; }
      if (res === 'envoye') { envoyes++; base.run('UPDATE push_abonnements SET dernier_envoi = ?, echecs = 0 WHERE id = ?', h.maintenant(), a.id); }
      else if (res === 'expire') base.run('DELETE FROM push_abonnements WHERE id = ?', a.id);
      else { echecs++; base.run('UPDATE push_abonnements SET echecs = echecs + 1 WHERE id = ?', a.id); base.run('DELETE FROM push_abonnements WHERE id = ? AND echecs >= 10', a.id); }
    }
    return { envoyes, echecs };
  }
  h.pousser = pousser;

  // Chaque notification de l'application part aussi sur le téléphone, si la catégorie est choisie.
  const notifierInterne = h.notifier;
  h.notifier = (uid, type, texte, lien, acteurId) => {
    notifierInterne(uid, type, texte, lien, acteurId);
    if (!cles || (acteurId && (acteurId === uid || h.bloque(uid, acteurId)))) return;
    const categorie = CATEGORIES_PUSH[type];
    if (!categorie || !prefs(uid)[categorie]) return;
    if (!base.get('SELECT 1 FROM push_abonnements WHERE utilisateur_id = ? LIMIT 1', uid)) return;
    pousser(uid, { titre: 'RUNAX', texte: String(texte).slice(0, 200), lien: lien || '#/notifications', tag: type }).catch((e) => h.journal.error('[push]', e.message));
  };

  r.get('/api/push/config', () => ({ actif: !!cles, clePublique: cles ? cles.publique.toString('base64url') : null }));

  r.post('/api/push/abonnements', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (!cles) throw erreur(503, 'non_configure', 'Notifications sur le téléphone non configurées sur le serveur.');
    const b = await lireJson(ctx.req);
    const endpoint = String(b.endpoint || '');
    const p256dh = String(b.keys?.p256dh || ''), auth = String(b.keys?.auth || '');
    if (!adresseAutorisee(endpoint, conf.push.originesEssai)) throw erreur(400, 'adresse_refusee', 'Service de notification non reconnu.');
    const cle = Buffer.from(p256dh, 'base64url'), sec = Buffer.from(auth, 'base64url');
    if (cle.length !== 65 || cle[0] !== 4 || sec.length !== 16) throw erreur(400, 'champs_invalides', 'Abonnement invalide.');
    const id = createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
    if (base.get('SELECT COUNT(*) n FROM push_abonnements WHERE utilisateur_id = ? AND id <> ?', u.id, id).n >= 10) throw erreur(429, 'limite', 'Trop d’appareils abonnés : retire-en un.');
    base.run(`INSERT INTO push_abonnements (id, utilisateur_id, endpoint, p256dh, auth, appareil, cree_le, echecs) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT (id) DO UPDATE SET utilisateur_id = excluded.utilisateur_id, p256dh = excluded.p256dh, auth = excluded.auth, appareil = excluded.appareil, echecs = 0`,
    id, u.id, endpoint, p256dh, auth, String(b.appareil || '').slice(0, 60) || null, h.maintenant());
    ctx.statut = 201;
    return { ok: true };
  });

  r.get('/api/push/abonnements', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return { actif: !!cles, preferences: prefs(u.id), appareils: base.all('SELECT appareil, cree_le, dernier_envoi FROM push_abonnements WHERE utilisateur_id = ? ORDER BY cree_le', u.id)
      .map((a) => ({ appareil: a.appareil, depuis: a.cree_le, dernierEnvoi: a.dernier_envoi })) };
  });

  r.delete('/api/push/abonnements', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const n = b.tous ? base.run('DELETE FROM push_abonnements WHERE utilisateur_id = ?', u.id).changes
      : base.run('DELETE FROM push_abonnements WHERE utilisateur_id = ? AND endpoint = ?', u.id, String(b.endpoint || '')).changes;
    return { ok: true, retires: n };
  });

  r.post('/api/push/essai', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const res = await pousser(u.id, { titre: 'RUNAX', texte: 'Notification d’essai : tout fonctionne sur cet appareil.', lien: '#/reglages/notifications', tag: 'essai' });
    if (!res.envoyes) throw erreur(409, 'aucun_appareil', res.echecs ? 'Le service de notification a refusé l’envoi.' : 'Aucun appareil abonné.');
    return res;
  });

  /** Rappel de la séance du jour, une fois par jour, à l'heure locale choisie. Renvoie le nombre de rappels. */
  async function envoyerRappels() {
    if (!cles) return 0;
    let n = 0;
    const maintenant = h.maintenant();
    for (const { utilisateur_id: uid } of base.all('SELECT DISTINCT utilisateur_id FROM push_abonnements')) {
      const u = base.get('SELECT id, profil FROM utilisateurs WHERE id = ?', uid);
      if (!u) continue;
      const profil = JSON.parse(u.profil || '{}');
      const p = { ...PREFERENCES_PUSH, ...(profil.push || {}) };
      if (!p.rappels || profil.effortSuspendu) continue; // douleur signalée : pas d'incitation à l'effort
      const fuseau = profil.fuseau || 'America/Toronto';
      const jour = dateDansFuseau(maintenant, fuseau);
      if (heureLocale(maintenant, fuseau) < p.heure) continue;
      if (base.get('SELECT 1 FROM push_rappels WHERE utilisateur_id = ? AND jour = ?', uid, jour)) continue;
      const l = base.get('SELECT contenu FROM plans WHERE utilisateur_id = ? AND actif = 1', uid);
      base.run('INSERT OR IGNORE INTO push_rappels (utilisateur_id, jour) VALUES (?, ?)', uid, jour);
      if (!l) continue;
      const plan = JSON.parse(l.contenu);
      const activites = base.all("SELECT id, sport, jour, seance_id seanceId FROM activites WHERE utilisateur_id = ? AND jour = ? AND doublon_de IS NULL AND source <> 'strava'", uid, jour);
      const s = toutesSeances(plan).find((x) => x.date === jour && !x.retiree && statutSeance(x, activites, jour).statut === 'prevue');
      if (!s) continue;
      const texte = s.type === 'competition' ? `Jour de course : ${s.libelle || s.course?.nom || 'ta compétition'}. Bonne course !`
        : `Séance du jour : ${s.libelle || s.type}${s.dureeMin ? ` · ${s.dureeMin} min` : ''}.`;
      const res = await pousser(uid, { titre: 'RUNAX', texte, lien: `#/entrainement/seance/${encodeURIComponent(s.id)}`, tag: 'rappel' });
      if (res.envoyes) n++;
    }
    return n;
  }
  h.envoyerRappels = envoyerRappels;
}
