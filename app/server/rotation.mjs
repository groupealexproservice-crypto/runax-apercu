// Rotation de la clé de chiffrement des jetons de connexion : rechiffre chaque valeur avec la clé active.
// Atomique (une transaction), idempotente, à blanc par défaut. Ne journalise jamais de jeton ni de clé : seulement des comptes.
import { chiffrer, dechiffrer, aRechiffrer } from './chiffrement.mjs';

/** `base` : objet de ./db.mjs ; `cles` : [active, ancienne…]. Retourne { total, rechiffrees, deja, illisibles }. */
export function rechiffrerJetons(base, cles, { appliquer = false } = {}) {
  const [active] = cles;
  if (!active) throw new Error('Clé active absente (RUNAX_CLE_CHIFFREMENT).');
  const lignes = base.all('SELECT utilisateur_id, fournisseur, jetons FROM connexions');
  const bilan = { total: lignes.length, rechiffrees: 0, deja: 0, illisibles: 0 };
  const nouvelles = [];
  for (const l of lignes) {
    if (!aRechiffrer(active, l.jetons)) { bilan.deja++; continue; }
    let clair;
    try { clair = dechiffrer(cles, l.jetons); } catch { bilan.illisibles++; continue; }
    nouvelles.push([chiffrer(active, clair), l.utilisateur_id, l.fournisseur]);
    bilan.rechiffrees++;
  }
  // Une valeur illisible interrompt tout : on ne laisse jamais une base à moitié rechiffrée sans le savoir.
  if (bilan.illisibles) return { ...bilan, appliquee: false };
  if (appliquer && nouvelles.length) {
    base.transaction(() => { for (const n of nouvelles) base.run('UPDATE connexions SET jetons = ? WHERE utilisateur_id = ? AND fournisseur = ?', ...n); });
  }
  return { ...bilan, appliquee: appliquer };
}
