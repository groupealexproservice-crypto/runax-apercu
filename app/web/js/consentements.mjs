// Consentements côté application : lecture de l'état, accord ou retrait explicite, file d'attente hors ligne.
// Le serveur garde le journal (date, version du texte, source). Rien n'est jamais accordé par défaut.

import { api } from './api.mjs';
import { etat } from './etat.mjs';

const CLE_ATTENTE = 'runax:consentements-en-attente';

export function estAccorde(type) {
  return etat.moi?.consentements?.[type]?.accorde === true;
}

function noterLocal(type, accorde) {
  if (!etat.moi) return;
  etat.moi.consentements = { ...(etat.moi.consentements || {}), [type]: { accorde, le: Date.now(), local: true } };
}

/** Enregistre un choix explicite (accorde : true ou false). Hors ligne : gardé et renvoyé plus tard. */
export async function choisir(type, accorde, { source = 'reglages', effacer = false } = {}) {
  if (typeof accorde !== 'boolean') throw new Error('Choix invalide.');
  noterLocal(type, accorde);
  try {
    const r = await api(`/api/consentements/${type}`, { methode: 'PUT', corps: { accorde, source, effacer } });
    if (etat.moi) etat.moi.consentements = r.etat;
    return r;
  } catch (e) {
    if (e.code !== 'hors_ligne' && !(e.statut >= 500)) throw e;
    const file = JSON.parse(localStorage.getItem(CLE_ATTENTE) || '[]');
    file.push({ type, accorde, source, effacer, utilisateurId: etat.moi?.id, le: Date.now() });
    localStorage.setItem(CLE_ATTENTE, JSON.stringify(file.slice(-20)));
    return { ok: false, enAttente: true };
  }
}

/** Renvoie les choix faits hors ligne (appelé avec la file d'envoi des sorties). */
export async function envoyerEnAttente() {
  const file = JSON.parse(localStorage.getItem(CLE_ATTENTE) || '[]');
  if (!file.length || !etat.moi) return;
  const restants = [];
  for (const c of file) {
    if (c.utilisateurId !== etat.moi.id) { restants.push(c); continue; }
    try { await api(`/api/consentements/${c.type}`, { methode: 'PUT', corps: { accorde: c.accorde, source: c.source, effacer: c.effacer } }); } catch { restants.push(c); }
  }
  localStorage.setItem(CLE_ATTENTE, JSON.stringify(restants));
}
