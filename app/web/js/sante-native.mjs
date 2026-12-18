// Passerelle Apple Santé (HealthKit) et Health Connect, dans l'application native seulement.
// Extension prévue : @capgo/capacitor-health 8.13.0 (API lue dans sa documentation et ses définitions).
// ÉTAT : PRÉPARÉE, JAMAIS ESSAYÉE SUR UN TÉLÉPHONE. Dans le navigateur, rien de tout ceci ne s'active.
// Lecture seule des séances (type, début, fin, durée, distance) ; aucune écriture dans Santé.

import { api } from './api.mjs';

const extension = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor?.Plugins?.Health || null : null);

/** { disponible, plateforme ('ios' | 'android' | null), raison } */
export async function etatSante() {
  const H = extension();
  if (!H) return { disponible: false, plateforme: null, raison: window.Capacitor?.isNativePlatform?.() ? 'Extension santé non installée dans cette version de l’application.' : 'Disponible seulement dans l’application iPhone ou Android.' };
  try {
    const r = await H.isAvailable();
    return { disponible: !!r.available, plateforme: r.platform === 'ios' || r.platform === 'android' ? r.platform : null, raison: r.available ? null : r.reason || 'Service santé indisponible sur ce téléphone.' };
  } catch (e) { return { disponible: false, plateforme: null, raison: e.message }; }
}

/** Ouvre l'écran système d'autorisation : lecture des séances et des distances seulement. */
export async function autoriserSante() {
  const H = extension();
  if (!H) throw new Error('Disponible seulement dans l’application native.');
  return H.requestAuthorization({ read: ['workouts', 'distance'] });
}

/** Lit les séances des `jours` derniers jours (pagination) et les envoie à BENEX ATHLETIC (résumés seulement). */
export async function importerSante({ jours = 30 } = {}) {
  const H = extension();
  const etat = await etatSante();
  if (!H || !etat.disponible) throw new Error(etat.raison || 'Service santé indisponible.');
  const fin = new Date(), debut = new Date(fin.getTime() - jours * 86400e3);
  const seances = [];
  let anchor;
  for (let page = 0; page < 5; page++) {
    const r = await H.queryWorkouts({ startDate: debut.toISOString(), endDate: fin.toISOString(), limit: 50, ascending: true, ...(anchor ? { anchor } : {}) });
    for (const w of r.workouts || []) seances.push({ workoutType: w.workoutType, startDate: w.startDate, endDate: w.endDate, duration: w.duration, totalDistance: w.totalDistance ?? null, platformId: w.platformId });
    anchor = r.anchor;
    if (!anchor) break;
  }
  return api('/api/activites/import-sante', { methode: 'POST', corps: { plateforme: etat.plateforme, seances } });
}
