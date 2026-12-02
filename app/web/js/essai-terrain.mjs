// Collecte de l'« essai terrain » pendant une vraie sortie, si l'athlète l'a activé.
// Garde sur l'appareil : instants et précisions des positions (pas les coordonnées), passages en
// arrière-plan, batterie si le navigateur la donne, annonces déclenchées. Rapport via shared/essai.mjs.

import { rapportEssai } from '../../shared/essai.mjs';

const CLE_ARME = 'runax-essai-arme', CLE_RAPPORTS = 'runax-essais';
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };
let s = null;

export const arme = () => lire(CLE_ARME, false) === true;
export const armer = (v) => ecrire(CLE_ARME, !!v);
export const rapports = () => lire(CLE_RAPPORTS, []);
export const enregistrerRapports = (liste) => ecrire(CLE_RAPPORTS, liste.slice(0, 10));

async function batterie() { try { const b = await navigator.getBattery?.(); return b ? b.level : null; } catch { return null; } }

export function capacites() {
  const voix = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : [];
  return {
    geolocalisation: typeof navigator !== 'undefined' && 'geolocation' in navigator,
    gpsNatif: !!window.Capacitor?.Plugins?.BackgroundGeolocation,
    ecranAllume: 'wakeLock' in navigator, vibrations: typeof navigator.vibrate === 'function',
    voix: typeof speechSynthesis !== 'undefined', voixFrancaises: voix.filter((x) => x.lang?.startsWith('fr')).length,
    batterie: typeof navigator.getBattery === 'function',
  };
}
export function appareil() {
  return {
    navigateur: navigator.userAgent.slice(0, 200), application: window.Capacitor?.isNativePlatform?.() ? 'native' : matchMedia?.('(display-mode: standalone)').matches ? 'web installée' : 'navigateur',
    ecran: `${screen.width}×${screen.height}`,
  };
}

export async function debutSortie({ sport, avecGps }) {
  if (!arme()) { s = null; return; }
  s = { debut: Date.now(), sport, avecGps, positions: [], caches: [], annonces: { voix: 0, vibrations: 0 }, batterieDebut: await batterie(), ecranGarde: false };
}
export function position(p) { if (s && s.positions.length < 30000) s.positions.push({ t: p.t, acc: p.acc }); }
export function visibilite(etat) {
  if (!s) return;
  if (etat === 'hidden') s.caches.push({ debut: Date.now(), fin: null });
  else { const c = s.caches.at(-1); if (c && c.fin == null) c.fin = Date.now(); }
}
export function annonce({ voix, vibration }) { if (s) { if (voix) s.annonces.voix++; if (vibration) s.annonces.vibrations++; } }
export function ecranGarde(ok) { if (s && ok) s.ecranGarde = true; }
export function annuler() { s = null; }

export async function finSortie() {
  if (!s) return null;
  const fin = Date.now();
  const b = await batterie();
  const r = rapportEssai({ ...s, fin, batterie: s.batterieDebut != null && b != null ? { debut: s.batterieDebut, fin: b } : null, appareil: appareil(), capacites: capacites() });
  r.id = crypto.randomUUID();
  r.brut = { debut: s.debut, fin, positions: s.positions, caches: s.caches, annonces: s.annonces, batterie: s.batterieDebut != null && b != null ? { debut: s.batterieDebut, fin: b } : null, ecranGarde: s.ecranGarde, sport: s.sport, avecGps: s.avecGps };
  enregistrerRapports([r, ...rapports()]);
  s = null;
  return r;
}

/** Confirmation par l'athlète (« j'ai entendu / senti ») : le rapport est recalculé. */
export function confirmer(id, champ, valeur) {
  const liste = rapports();
  const i = liste.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const ancien = liste[i];
  const conf = { ...ancien.confirmations, [champ]: valeur };
  const n = { ...rapportEssai({ ...ancien.brut, confirmations: conf, appareil: ancien.appareil, capacites: ancien.capacites }), id: ancien.id, brut: ancien.brut, envoyeLe: ancien.envoyeLe || null };
  liste[i] = n;
  enregistrerRapports(liste);
  return n;
}
