// Annonces vocales (synthèse vocale de l'appareil). Désactivées par défaut ; aucune voix n'est simulée :
// si l'appareil n'a pas de voix française, l'application le dit.

let voix = null;
function choisir() {
  const toutes = window.speechSynthesis?.getVoices?.() || [];
  voix = toutes.find((v) => v.lang === 'fr-CA') || toutes.find((v) => v.lang?.startsWith('fr')) || null;
}
if ('speechSynthesis' in window) { choisir(); window.speechSynthesis.addEventListener?.('voiceschanged', choisir); }

export const voixDisponible = () => 'speechSynthesis' in window;
export const voixFrancaise = () => (choisir(), !!voix);

export function dire(texte) {
  if (!('speechSynthesis' in window) || !texte) return false;
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = voix?.lang || 'fr-CA';
  if (voix) u.voice = voix;
  u.rate = 1.02;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}
