// Consentements : état courant, journal (ajout seulement), accord ou retrait explicite.
// Retirer l'accord « fréquence cardiaque » peut aussi effacer les mesures déjà enregistrées.

import { erreur, lireJson } from './http.mjs';
import { CONSENTEMENTS, TYPES_CONSENTEMENT, VERSION_TEXTES, typeConsentementValide } from '../shared/consentements.mjs';
import { resumer, validerTrace } from '../shared/track.mjs';

/** État courant des consentements d'un compte : { type: { accorde, le, version } | null }. */
export function etatConsentements(base, uid) {
  const out = Object.fromEntries(TYPES_CONSENTEMENT.map((t) => [t, null]));
  for (const l of base.all('SELECT type, accorde, version, le FROM consentements WHERE id IN (SELECT MAX(id) FROM consentements WHERE utilisateur_id = ? GROUP BY type)', uid)) {
    if (typeConsentementValide(l.type)) out[l.type] = { accorde: l.accorde === 1, le: l.le, version: l.version };
  }
  return out;
}

export function consenti(base, uid, type) {
  return etatConsentements(base, uid)[type]?.accorde === true;
}

/** Retire la fréquence cardiaque de toutes les sorties d'un compte (après retrait du consentement). */
function effacerFc(base, uid) {
  let n = 0;
  for (const a of base.all('SELECT id, trace FROM activites WHERE utilisateur_id = ?', uid)) {
    const t = JSON.parse(a.trace);
    if (!Array.isArray(t.fc) || !t.fc.length) continue;
    t.fc = [];
    let resume;
    try { resume = resumer(validerTrace({ ...t, etat: 'termine' })); } catch { resume = null; }
    if (resume) base.run('UPDATE activites SET trace = ?, resume = ? WHERE id = ?', JSON.stringify(t), JSON.stringify(resume), a.id);
    else {
      const r = JSON.parse(base.get('SELECT resume FROM activites WHERE id = ?', a.id).resume);
      base.run('UPDATE activites SET trace = ?, resume = ? WHERE id = ?', JSON.stringify(t), JSON.stringify({ ...r, fc: null }), a.id);
    }
    n++;
  }
  return n;
}

export function routesConsentements(r, h) {
  const { base } = h;

  r.get('/api/consentements', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return {
      version: VERSION_TEXTES, textes: CONSENTEMENTS, etat: etatConsentements(base, u.id),
      journal: base.all('SELECT type, accorde, version, source, le FROM consentements WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 200', u.id)
        .map((l) => ({ ...l, accorde: l.accorde === 1 })),
    };
  });

  r.put('/api/consentements/:type', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const type = ctx.params.type;
    if (!typeConsentementValide(type)) throw erreur(404, 'introuvable', 'Consentement inconnu.');
    const b = await lireJson(ctx.req);
    // Seul un « true » explicite vaut accord : jamais d'accord implicite ni par défaut.
    if (typeof b.accorde !== 'boolean') throw erreur(400, 'choix_requis', 'Indique clairement ton choix (accepter ou refuser).');
    const source = ['reglages', 'bouton-autoriser', 'capteur', 'import', 'application'].includes(b.source) ? b.source : 'reglages';
    base.run('INSERT INTO consentements (utilisateur_id, type, accorde, version, source, le) VALUES (?, ?, ?, ?, ?, ?)',
      u.id, type, b.accorde ? 1 : 0, VERSION_TEXTES, source, h.maintenant());
    let effacees = 0;
    if (type === 'frequence_cardiaque' && !b.accorde && b.effacer === true) effacees = base.transaction(() => effacerFc(base, u.id));
    return { ok: true, etat: etatConsentements(base, u.id), effacees };
  });
}
