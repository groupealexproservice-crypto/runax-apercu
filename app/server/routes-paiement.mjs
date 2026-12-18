// Paiement du coaching : la boutique Shopify BENEX ATHLETIC encaisse ; BENEX ATHLETIC reçoit les webhooks signés
// (HMAC-SHA256 avec le secret de l'application Shopify) et active ou termine le suivi.
// Aucun paiement n'est traité par BENEX ATHLETIC. Sans secret configuré, la route refuse tout.
//
// orders/paid       → dossier actif (formule selon le SKU), échéance + 31 jours (renouvelée à chaque paiement)
// orders/cancelled  → fin du suivi (droits futurs retirés, plan et historique conservés)
// refunds/create    → fin du suivi
// Idempotent : un même webhook (X-Shopify-Webhook-Id) ou une même commande n'est traité qu'une fois.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { erreur, lireCorps } from './http.mjs';
import { FORMULES } from './formules.mjs';

export const DUREE_PERIODE_MS = 31 * 86400e3;

/** Signature Shopify : base64(HMAC-SHA256(secret, corps brut)). */
export function signatureShopify(secret, corps) {
  return createHmac('sha256', secret).update(corps).digest('base64');
}

/** Termine les suivis payés arrivés à échéance (paiement non renouvelé). Le plan et l'historique restent. */
export function expirerDossiers(base, maintenant) {
  const echus = base.all("SELECT athlete_id FROM coaching_dossiers WHERE statut = 'actif' AND source = 'paiement' AND fin IS NOT NULL AND fin < ?", maintenant);
  for (const { athlete_id: id } of echus) {
    base.run("UPDATE coaching_dossiers SET statut = 'termine', maj_par = 'echeance', maj_le = ? WHERE athlete_id = ?", maintenant, id);
    base.run("UPDATE plan_changements SET statut = 'annule', commentaire = 'Fin du suivi' WHERE utilisateur_id = ? AND statut = 'en_attente_coach'", id);
  }
  return echus.length;
}

/** Dossier de coaching d'un athlète, après expiration éventuelle. */
export function lireDossier(base, athleteId, maintenant) {
  expirerDossiers(base, maintenant);
  return base.get('SELECT * FROM coaching_dossiers WHERE athlete_id = ?', athleteId) || null;
}

export function routesPaiement(r, h) {
  const { base, conf } = h;

  // Le suivi n'est activé que sur un compte dont l'adresse est confirmée (sinon, quelqu'un qui aurait
  // ouvert un compte avec l'adresse d'un autre profiterait de son paiement). Sinon : en attente.
  function activer({ courriel, formule, commande, payeLe }) {
    const athlete = base.get('SELECT id, courriel, courriel_verifie FROM utilisateurs WHERE lower(courriel) = lower(?)', courriel);
    if (!athlete) return { statut: 'compte_inconnu', enAttente: true };
    if (!athlete.courriel_verifie) {
      h.notifier(athlete.id, 'coaching', 'Paiement reçu : confirme ton adresse courriel pour activer ton suivi.', '#/vous');
      return { statut: 'courriel_a_confirmer', enAttente: true };
    }
    const coach = conf.paiement.coachCourriel ? base.get('SELECT id, courriel FROM utilisateurs WHERE lower(courriel) = lower(?)', conf.paiement.coachCourriel) : null;
    const coachId = coach && h.role(coach.courriel) !== 'membre' ? coach.id : null;
    const ex = base.get('SELECT * FROM coaching_dossiers WHERE athlete_id = ?', athlete.id);
    const fin = Math.max(payeLe, ex?.statut === 'actif' && ex.fin ? ex.fin : 0) + DUREE_PERIODE_MS;
    if (ex) base.run("UPDATE coaching_dossiers SET statut = 'actif', coach_id = COALESCE(coach_id, ?), formule = ?, source = 'paiement', fin = ?, maj_par = 'shopify', maj_le = ? WHERE athlete_id = ?", coachId, formule, fin, h.maintenant(), athlete.id);
    else base.run("INSERT INTO coaching_dossiers (athlete_id, coach_id, statut, formule, source, debut, fin, maj_par, maj_le) VALUES (?, ?, 'actif', ?, 'paiement', ?, ?, 'shopify', ?)", athlete.id, coachId, formule, payeLe, fin, h.maintenant());
    base.run('INSERT INTO coaching_historique (id, athlete_id, evenement, details, par, le) VALUES (?, ?, ?, ?, ?, ?)', h.id(), athlete.id, 'paiement', JSON.stringify({ commande, formule, fin }), 'shopify', h.maintenant());
    h.notifier(athlete.id, 'coaching', 'Paiement confirmé : ton suivi de coaching est actif.', '#/coaching');
    if (coachId) h.notifier(coachId, 'coaching', 'Nouvel athlète en suivi (paiement confirmé).', '#/coach');
    return { statut: coachId ? 'active' : 'active_sans_coach', athleteId: athlete.id };
  }

  function terminer({ courriel, commande, raison }) {
    const athlete = base.get('SELECT id FROM utilisateurs WHERE lower(courriel) = lower(?)', courriel);
    if (!athlete) return { statut: 'compte_inconnu' };
    base.run("UPDATE coaching_dossiers SET statut = 'termine', fin = ?, maj_par = 'shopify', maj_le = ? WHERE athlete_id = ? AND source = 'paiement'", h.maintenant(), h.maintenant(), athlete.id);
    base.run("UPDATE plan_changements SET statut = 'annule', commentaire = 'Fin du suivi' WHERE utilisateur_id = ? AND statut = 'en_attente_coach'", athlete.id);
    base.run('INSERT INTO coaching_historique (id, athlete_id, evenement, details, par, le) VALUES (?, ?, ?, ?, ?, ?)', h.id(), athlete.id, 'fin', JSON.stringify({ commande, raison }), 'shopify', h.maintenant());
    h.notifier(athlete.id, 'coaching', 'Ton suivi de coaching est terminé. Ton plan et ton historique restent disponibles.', '#/coaching');
    return { statut: 'termine' };
  }

  // Appelé quand une adresse est confirmée : applique les paiements reçus avant (dans l'ordre).
  h.appliquerPaiementsEnAttente = (uid) => {
    const u = base.get('SELECT courriel FROM utilisateurs WHERE id = ?', uid);
    if (!u) return 0;
    const lignes = base.all("SELECT * FROM paiements WHERE en_attente = 1 AND lower(courriel) = lower(?) ORDER BY paye_le", u.courriel);
    for (const l of lignes) {
      const res = activer({ courriel: u.courriel, formule: l.formule, commande: l.commande, payeLe: l.paye_le });
      base.run('UPDATE paiements SET en_attente = 0, resultat = ? WHERE cle = ?', JSON.stringify(res), l.cle);
    }
    return lignes.length;
  };

  r.post('/api/webhooks/shopify', async (ctx) => {
    const secret = conf.paiement.secretShopify;
    if (!secret) throw erreur(503, 'non_configure', 'Webhooks Shopify non configurés.');
    const brut = await lireCorps(ctx.req, 1024 * 1024);
    const recue = String(ctx.req.headers['x-shopify-hmac-sha256'] || '');
    const attendue = signatureShopify(secret, brut);
    const a = Buffer.from(recue), b = Buffer.from(attendue);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw erreur(401, 'signature', 'Signature invalide.');
    const attendu = conf.paiement.domaineBoutiqueInterne;
    if (attendu && String(ctx.req.headers['x-shopify-shop-domain'] || '').toLowerCase() !== attendu) throw erreur(401, 'boutique', 'Boutique inconnue.');
    const sujet = String(ctx.req.headers['x-shopify-topic'] || '');
    const idWebhook = String(ctx.req.headers['x-shopify-webhook-id'] || '');
    let corps;
    try { corps = JSON.parse(brut.toString('utf8')); } catch { throw erreur(400, 'json', 'Corps invalide.'); }
    const commande = String(corps.order_id || corps.id || '');
    const cle = idWebhook || `${sujet}:${commande}`;
    const deja = base.get('SELECT resultat FROM paiements WHERE cle = ?', cle);
    if (deja) return { ok: true, rejoue: true, resultat: JSON.parse(deja.resultat) };
    const courriel = String(corps.email || corps.customer?.email || corps.contact_email || '').trim();
    const skus = (corps.line_items || []).map((l) => String(l.sku || ''));
    const formule = FORMULES.find((f) => conf.paiement.skus[f] && skus.includes(conf.paiement.skus[f])) || null;
    const payeLe = Date.parse(corps.processed_at || corps.created_at || '') || h.maintenant();
    // Verrou d'idempotence AVANT l'effet : la clé est réservée d'abord (INSERT OR IGNORE). Une seconde livraison
    // de la même clé, même simultanée ou traitée par un autre exemplaire du serveur, n'applique rien.
    const reserve = base.run('INSERT OR IGNORE INTO paiements (cle, sujet, commande, courriel, formule, paye_le, resultat, en_attente, recu_le) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)',
      cle, sujet, commande, courriel.toLowerCase(), formule, payeLe, '{"statut":"en_cours"}', h.maintenant());
    if (!reserve.changes) {
      const autre = base.get('SELECT resultat FROM paiements WHERE cle = ?', cle);
      return { ok: true, rejoue: true, resultat: JSON.parse(autre?.resultat || '{"statut":"en_cours"}') };
    }
    let resultat = { statut: 'ignore' };
    try {
      if (sujet === 'orders/paid' && formule && courriel) resultat = activer({ courriel, formule, commande, payeLe });
      else if ((sujet === 'orders/cancelled' || sujet === 'refunds/create') && courriel) {
        // Une annulation retire aussi un paiement encore en attente pour la même commande.
        base.run("UPDATE paiements SET en_attente = 0, resultat = '{\"statut\":\"annule\"}' WHERE en_attente = 1 AND commande = ? AND cle <> ?", commande, cle);
        resultat = terminer({ courriel, commande, raison: sujet });
      }
    } catch (e) {
      base.run('DELETE FROM paiements WHERE cle = ?', cle); // l'effet a échoué : la livraison pourra être rejouée
      throw e;
    }
    const { enAttente, ...public_ } = resultat;
    base.run('UPDATE paiements SET resultat = ?, en_attente = ? WHERE cle = ?', JSON.stringify(public_), enAttente ? 1 : 0, cle);
    if (resultat.statut?.startsWith('active')) {
      await h.envoyerCourriel({ a: courriel, cle: `paiement-${cle}`, objet: 'BENEX ATHLETIC · ton suivi de coaching est actif',
        texte: `Bonjour,\n\nTon paiement est confirmé : ton suivi de coaching BENEX ATHLETIC est actif.\nÉcris à ton coach dans l’application : ${conf.origine}/#/coaching\n\nTon plan et ton historique restent à toi, même si le suivi s’arrête.` }).catch((e) => h.journal.error('[courriel]', e.message));
    }
    return { ok: true, resultat: public_ };
  });
}
