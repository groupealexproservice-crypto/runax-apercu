// Applique l'apparence choisie (et suit le téléphone en mode automatique).
export function appliquerApparence() {
  let choix = 'auto';
  try { choix = localStorage.getItem('runax-apparence') || 'auto'; } catch { /* stockage indisponible */ }
  const sombre = choix === 'sombre' || (choix === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('sombre', sombre);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sombre ? '#0d0e1f' : '#fbf8f4');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', appliquerApparence);
