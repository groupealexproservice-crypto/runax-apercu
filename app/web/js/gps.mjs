// Accès à la position. Deux sources :
//  - navigateur (navigator.geolocation) : suivi tant que l'écran reste allumé et l'application au premier plan ;
//  - application native (Capacitor + extension de géolocalisation en arrière-plan), si elle est installée.
// Aucune position n'est inventée : sans source disponible, l'état est « indisponible ».

const natif = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.BackgroundGeolocation;

export function sourceGps() {
  if (natif()) return 'native';
  return 'geolocation' in navigator ? 'navigateur' : 'aucune';
}

/** 'accordee' | 'refusee' | 'a-demander' | 'inconnue' */
export async function etatPermission() {
  if (natif()) return 'inconnue';
  try {
    const p = await navigator.permissions.query({ name: 'geolocation' });
    return { granted: 'accordee', denied: 'refusee', prompt: 'a-demander' }[p.state] || 'inconnue';
  } catch { return 'inconnue'; }
}

export function contexteSecurise() {
  return window.isSecureContext || natif();
}

const vitesse = (v) => (Number.isFinite(v) && v >= 0 ? v : undefined);

/**
 * Suit la position. surPosition({t, lat, lon, acc, alt, vit}) ; surErreur({code, message}).
 * `vit` : vitesse Doppler de l'appareil (m/s) quand le système la donne ; jamais inventée.
 * Codes : 'refusee', 'indisponible', 'delai', 'non-securise', 'aucune-source'.
 * Option `arrierePlan` : le suivi écran verrouillé (application native) n'est utilisé qu'avec
 * le consentement séparé « position en arrière-plan » ; sinon, suivi au premier plan seulement.
 * Renvoie une fonction d'arrêt.
 */
export function suivre(surPosition, surErreur, { arrierePlan = false } = {}) {
  if (natif() && arrierePlan) {
    const BG = window.Capacitor.Plugins.BackgroundGeolocation;
    let id = null, arrete = false;
    BG.addWatcher({
      backgroundTitle: 'BENEX ATHLETIC enregistre ta sortie', backgroundMessage: 'Ta position sert à mesurer la distance de la sortie en cours.',
      requestPermissions: true, stale: false, distanceFilter: 0,
    }, (loc, err) => {
      if (err) return surErreur({ code: err.code === 'NOT_AUTHORIZED' ? 'refusee' : 'indisponible', message: err.message });
      surPosition({ t: loc.time || Date.now(), lat: loc.latitude, lon: loc.longitude, acc: loc.accuracy, alt: loc.altitude ?? undefined, vit: vitesse(loc.speed) });
    }).then((w) => { id = w; if (arrete) BG.removeWatcher({ id }); });
    return () => { arrete = true; if (id) BG.removeWatcher({ id }); };
  }
  if (!('geolocation' in navigator)) { surErreur({ code: 'aucune-source', message: 'Cet appareil ne fournit pas de position.' }); return () => {}; }
  if (!contexteSecurise()) { surErreur({ code: 'non-securise', message: 'La position n’est accessible qu’en HTTPS.' }); return () => {}; }
  const id = navigator.geolocation.watchPosition(
    (p) => surPosition({ t: p.timestamp || Date.now(), lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, alt: p.coords.altitude ?? undefined, vit: vitesse(p.coords.speed) }),
    (e) => surErreur({ code: e.code === 1 ? 'refusee' : e.code === 3 ? 'delai' : 'indisponible', message: e.message }),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

export const MESSAGES_ERREUR = {
  refusee: 'Tu as refusé l’accès à ta position. Pour mesurer la distance, autorise BENEX ATHLETIC dans les réglages de localisation de ton téléphone ou du navigateur, puis réessaie. Tu peux aussi continuer sans GPS : seule la durée sera mesurée.',
  indisponible: 'Position indisponible pour l’instant. Vérifie que la localisation de l’appareil est activée et place-toi à découvert.',
  delai: 'Le GPS met du temps à répondre. Place-toi à découvert, loin des grands bâtiments.',
  'non-securise': 'Ce navigateur n’accorde la position qu’à une page sécurisée (HTTPS). Ouvre BENEX ATHLETIC par son adresse https.',
  'aucune-source': 'Cet appareil ne fournit pas de position.',
};
